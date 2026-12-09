<?php

declare(strict_types=1);

// Prevent Windows/Apache PCRE JIT memory allocation warnings from escalating into HTTP 500s.
@ini_set('pcre.jit', '0');

// Simple PSR-4 autoloader for App\* classes under backend/src/
spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $path = __DIR__ . DIRECTORY_SEPARATOR . str_replace('\\', DIRECTORY_SEPARATOR, $relative) . '.php';
    if (is_file($path)) {
        require_once $path;
    }
});

use App\Controllers\AdminAiController;
use App\Controllers\AdminAuthController;
use App\Controllers\AdminController;
use App\Controllers\AdminRoleController;
use App\Controllers\AiChatController;
use App\Controllers\AuthController;
use App\Controllers\BitcoinController;
use App\Controllers\ControlCenterController;
use App\Controllers\CookieConsentController;
use App\Controllers\ExamController;
use App\Controllers\LanguageController;
use App\Controllers\LearningController;
use App\Controllers\PlaygroundController;
use App\Controllers\ProfileController;
use App\Controllers\ProjectController;
use App\Controllers\ProtocolController;
use App\Controllers\SimulatorController;
use App\Controllers\TechnologyController;
use App\Controllers\ToolController;
use App\Controllers\TopologyController;
use App\Controllers\UserController;
use App\Core\Database;
use App\Core\ErrorHandler;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;
use App\Core\SessionManager;
use App\Middleware\AdminAuthMiddleware;
use App\Middleware\AuthMiddleware;
use App\Middleware\CorsMiddleware;
use App\Middleware\CsrfMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Services\RateLimiter;

$config = require __DIR__ . '/../config/config.php';

ErrorHandler::register((bool) ($config['app']['debug'] ?? false));
CorsMiddleware::handle($config['app']['allowed_origins'] ?? []);
Request::setTrustedProxies($config['rate_limits']['trusted_proxies'] ?? []);
Database::configure($config['db']);
RateLimiter::setConfig($config);
SessionManager::start($config['session']);
AuthController::setConfig($config);
AdminAuthController::init($config);
ProfileController::setConfig($config);
AiChatController::setConfig($config);
AdminAiController::setConfig($config);

$router = new Router();

// Health & Root Info
$healthHandler = static function (Request $request): void {
    $pdo = Database::connection();
    $dbTime = $pdo->query('SELECT NOW()')->fetchColumn();
    Response::ok('NETPROTOCOL EXPLORER API is healthy.', [
        'service' => 'netprotocol-explorer-api',
        'php_version' => PHP_VERSION,
        'db_connected' => true,
        'db_time' => $dbTime,
    ]);
};
$router->get('/', $healthHandler);
$router->get('/health', $healthHandler);

// 1. /api/auth/* (Authentication, Sessions, 2FA, Account Recovery)
$router->get('/auth/csrf', [AuthController::class, 'csrf']);
$router->post('/auth/register', [AuthController::class, 'register'], [RateLimitMiddleware::limit('auth_register', 8, 900)]);
$router->post('/auth/login', [AuthController::class, 'login'], [RateLimitMiddleware::limit('auth_login', 8, 900)]);
$router->post('/auth/logout', [AuthController::class, 'logout']);
$router->get('/auth/me', [AuthController::class, 'me'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/forgot-password', [AuthController::class, 'forgotPassword'], [RateLimitMiddleware::limit('auth_forgot', 5, 900)]);
$router->post('/auth/reset-password', [AuthController::class, 'resetPassword'], [RateLimitMiddleware::limit('auth_reset', 5, 900)]);
$router->post('/auth/verify-email', [AuthController::class, 'verifyEmail'], [RateLimitMiddleware::limit('auth_otp_verify', 12, 900)]);
$router->get('/auth/verify-email', [AuthController::class, 'verifyEmail'], [RateLimitMiddleware::limit('auth_otp_verify', 12, 900)]);
$router->post('/auth/resend-verification', [AuthController::class, 'resendVerification'], [RateLimitMiddleware::limit('auth_otp_resend', 8, 900)]);
$router->post('/auth/send-verification-otp', [AuthController::class, 'sendVerificationOtp'], [RateLimitMiddleware::limit('auth_otp_send', 8, 900)]);
$router->post('/auth/resend-verification-otp', [AuthController::class, 'sendVerificationOtp'], [RateLimitMiddleware::limit('auth_otp_resend', 8, 900)]);
$router->post('/auth/verify-email-otp', [AuthController::class, 'verifyEmailOtp'], [RateLimitMiddleware::limit('auth_otp_verify', 12, 900)]);
$router->get('/auth/verification-status', [AuthController::class, 'verificationStatus'], [RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/auth/google/status', [AuthController::class, 'googleStatus']);
$router->get('/auth/google', [AuthController::class, 'googleRedirect'], [RateLimitMiddleware::limit('auth_google', 25, 300)]);
$router->get('/auth/google/callback', [AuthController::class, 'googleCallback'], [RateLimitMiddleware::limit('auth_google', 25, 300)]);
$router->post('/auth/change-password', [AuthController::class, 'changePassword'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/account-recovery', [AuthController::class, 'requestAccountRecovery'], [RateLimitMiddleware::limit('auth_recovery', 4, 900)]);
$router->post('/auth/account-recovery/confirm', [AuthController::class, 'confirmAccountRecovery'], [RateLimitMiddleware::limit('auth_recovery_confirm', 5, 900)]);

$router->get('/auth/sessions', [AuthController::class, 'sessions'], [AuthMiddleware::requireAuth()]);
$router->delete('/auth/sessions/{id}', [AuthController::class, 'revokeSession'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/logout-all', [AuthController::class, 'logoutAllOther'], [AuthMiddleware::requireAuth()]);

$router->post('/auth/2fa/setup', [AuthController::class, 'setupTwoFactor'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/2fa/verify-setup', [AuthController::class, 'verifyTwoFactorSetup'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/2fa/verify-login', [AuthController::class, 'verifyTwoFactorLogin'], [RateLimitMiddleware::limit('auth_2fa', 8, 300)]);
$router->post('/auth/2fa/disable', [AuthController::class, 'disableTwoFactor'], [AuthMiddleware::requireAuth()]);
$router->post('/auth/2fa/recovery-codes', [AuthController::class, 'regenerateRecoveryCodes'], [AuthMiddleware::requireAuth()]);

// 2. /api/profile & /api/users/*
$router->get('/profile', [ProfileController::class, 'show'], [AuthMiddleware::requireAuth()]);
$router->patch('/profile', [ProfileController::class, 'update'], [AuthMiddleware::requireAuth()]);
$router->post('/profile/avatar', [ProfileController::class, 'uploadAvatar'], [AuthMiddleware::requireAuth()]);
$router->post('/profile/change-email', [ProfileController::class, 'requestEmailChange'], [AuthMiddleware::requireAuth()]);
$router->delete('/profile/account', [ProfileController::class, 'deleteAccount'], [AuthMiddleware::requireAuth()]);

// Canonical /api/user/* aliases (Part 9 specification)
$router->get('/user/profile', [ProfileController::class, 'show'], [AuthMiddleware::requireAuth()]);
$router->put('/user/profile', [ProfileController::class, 'update'], [AuthMiddleware::requireAuth()]);
$router->put('/user/change-password', [AuthController::class, 'changePassword'], [AuthMiddleware::requireAuth()]);

$router->get('/users/profile', [UserController::class, 'getProfile'], [AuthMiddleware::requireAuth()]);
$router->put('/users/profile', [UserController::class, 'updateProfile'], [AuthMiddleware::requireAuth()]);
$router->get('/users/settings', [UserController::class, 'getSettings'], [AuthMiddleware::requireAuth()]);
$router->put('/users/settings', [UserController::class, 'updateSettings'], [AuthMiddleware::requireAuth()]);
$router->get('/users/notifications', [UserController::class, 'getNotifications'], [AuthMiddleware::requireAuth()]);
$router->put('/users/notifications/{id}/read', [UserController::class, 'markNotificationRead'], [AuthMiddleware::requireAuth()]);
$router->get('/users/activity', [UserController::class, 'getActivity'], [AuthMiddleware::requireAuth()]);

// 3. /api/protocols/*
$router->get('/protocols/categories', [ProtocolController::class, 'categories']);
$router->get('/protocols/bookmarks', [ProtocolController::class, 'bookmarks'], [AuthMiddleware::requireAuth()]);
$router->get('/protocols', [ProtocolController::class, 'index'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/protocols/{id}', [ProtocolController::class, 'show'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->post('/protocols', [ProtocolController::class, 'store'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.create', 'protocols.manage'),
]);
$router->put('/protocols/{id}', [ProtocolController::class, 'update'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.update', 'protocols.manage'),
]);
$router->delete('/protocols/{id}', [ProtocolController::class, 'destroy'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.delete', 'protocols.manage'),
]);
$router->post('/protocols/{id}/bookmark', [ProtocolController::class, 'toggleBookmark'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('learning.track'),
]);

// 4. /api/languages/*, /api/technologies/*, /api/tools/*
$router->get('/languages', [LanguageController::class, 'index'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/languages/{id}', [LanguageController::class, 'show'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/technologies', [TechnologyController::class, 'index'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/technologies/{id}', [TechnologyController::class, 'show'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/tools', [ToolController::class, 'index'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->get('/tools/{id}', [ToolController::class, 'show'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('search_api', 90, 60)]);
$router->post('/tools/dns-lookup', [ToolController::class, 'dnsLookup'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('tools_diag', 30, 300)]);
$router->post('/tools/http-headers', [ToolController::class, 'httpHeaders'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('tools_diag', 30, 300)]);
$router->post('/tools/ip-info', [ToolController::class, 'ipInfo'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('tools_diag', 30, 300)]);

// 4b. /api/cookie-consent
$router->get('/cookie-consent', [CookieConsentController::class, 'show'], [AuthMiddleware::optionalAuth()]);
$router->post('/cookie-consent', [CookieConsentController::class, 'store'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('cookie_consent', 30, 300)]);
$router->post('/cookie-consent/revoke', [CookieConsentController::class, 'revoke'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('cookie_consent', 30, 300)]);

// 5. /api/learning/* & /api/projects/* & /api/exams/*
$router->get('/learning/progress', [LearningController::class, 'getProgress'], [AuthMiddleware::requireAuth()]);
$router->post('/learning/progress', [LearningController::class, 'updateProgress'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('learning.track'),
]);
$router->get('/learning/summary', [LearningController::class, 'getSummary'], [AuthMiddleware::requireAuth()]);

$router->get('/projects', [ProjectController::class, 'index'], [AuthMiddleware::optionalAuth()]);
$router->post('/projects/{id}/progress', [ProjectController::class, 'updateProgress'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('learning.track'),
]);

$router->get('/exams/categories', [ExamController::class, 'categories']);
$router->get('/exams/questions', [ExamController::class, 'questions'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('exams.view', 'exams.take'),
    RateLimitMiddleware::limit('search_api', 90, 60),
]);
$router->post('/exams/attempts', [ExamController::class, 'submitAttempt'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('exams.take'),
    RateLimitMiddleware::limit('simulators_api', 60, 60),
]);
$router->get('/exams/attempts', [ExamController::class, 'attempts'], [AuthMiddleware::requireAuth()]);
$router->get('/exams/attempts/{id}', [ExamController::class, 'showAttempt'], [AuthMiddleware::requireAuth()]);

// 6. /api/topologies/* & /api/simulators/* & /api/playground/*
$router->get('/topologies', [TopologyController::class, 'index'], [AuthMiddleware::requireAuth()]);
$router->post('/topologies', [TopologyController::class, 'store'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->delete('/topologies/{id}', [TopologyController::class, 'destroy'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);

$router->get('/simulators/progress', [SimulatorController::class, 'listProgress'], [AuthMiddleware::optionalAuth()]);
$router->post('/simulators/progress', [SimulatorController::class, 'saveProgress'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->post('/simulators/{id}/bookmark', [SimulatorController::class, 'toggleBookmark'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->post('/simulators/{id}/challenge', [SimulatorController::class, 'submitChallenge'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);

$router->post('/playground/execute', [PlaygroundController::class, 'execute'], [
    AuthMiddleware::requireAuth(),
    RateLimitMiddleware::limit('playground_exec', 30, 300),
]);
$router->post('/playground/demo-echo', [PlaygroundController::class, 'demoEcho'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('playground_exec', 30, 300)]);
$router->get('/playground/history', [PlaygroundController::class, 'history'], [AuthMiddleware::requireAuth()]);
$router->delete('/playground/history/{id}', [PlaygroundController::class, 'deleteHistory'], [AuthMiddleware::requireAuth()]);

// 7. /api/admin/* (Granular Permission-Protected Administrative APIs)
$router->get('/admin/overview', [AdminController::class, 'overview'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('analytics.view', 'users.view'),
]);
$router->get('/admin/users', [AdminController::class, 'users'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.view'),
]);
$router->get('/admin/users/{id}', [AdminController::class, 'showUser'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.view'),
]);
$router->patch('/admin/users/{id}', [AdminController::class, 'updateUser'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.update'),
]);
$router->post('/admin/users/{id}/suspend', [AdminController::class, 'suspendUser'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.suspend'),
]);
$router->post('/admin/users/{id}/restore', [AdminController::class, 'restoreUser'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.restore'),
]);
$router->put('/admin/users/{id}/role', [AdminController::class, 'updateUserRole'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.assign'),
]);
$router->put('/admin/users/{id}/status', [AdminController::class, 'updateUserStatus'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('users.update'),
]);

// Roles & Permissions Management
$router->get('/admin/roles', [AdminRoleController::class, 'listRoles'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.view'),
]);
$router->post('/admin/roles', [AdminRoleController::class, 'createRole'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.create'),
]);
$router->patch('/admin/roles/{id}', [AdminRoleController::class, 'updateRole'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.update'),
]);
$router->delete('/admin/roles/{id}', [AdminRoleController::class, 'deleteRole'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.delete'),
]);
$router->get('/admin/permissions', [AdminRoleController::class, 'listPermissions'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.view'),
]);
$router->post('/admin/roles/{id}/permissions', [AdminRoleController::class, 'assignPermission'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.update'),
]);
$router->delete('/admin/roles/{id}/permissions/{permissionId}', [AdminRoleController::class, 'revokePermission'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('roles.update'),
]);

// Content & System Admin Routes
$router->post('/admin/categories', [AdminController::class, 'createCategory'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.create', 'protocols.manage'),
]);
$router->delete('/admin/categories/{id}', [AdminController::class, 'deleteCategory'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.delete', 'protocols.manage'),
]);
$router->post('/admin/languages', [AdminController::class, 'createLanguage'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.create', 'protocols.manage'),
]);
$router->delete('/admin/languages/{id}', [AdminController::class, 'deleteLanguage'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.delete', 'protocols.manage'),
]);
$router->post('/admin/technologies', [AdminController::class, 'createTechnology'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.create', 'protocols.manage'),
]);
$router->delete('/admin/technologies/{id}', [AdminController::class, 'deleteTechnology'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('protocols.delete', 'protocols.manage'),
]);
$router->post('/admin/projects', [AdminController::class, 'createProject'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('projects.create'),
]);
$router->delete('/admin/projects/{id}', [AdminController::class, 'deleteProject'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('projects.delete'),
]);
$router->get('/admin/questions', [AdminController::class, 'listQuestions'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('exams.create', 'exams.update', 'exams.manage'),
]);
$router->post('/admin/questions', [AdminController::class, 'createQuestion'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('exams.create', 'exams.manage'),
]);
$router->delete('/admin/questions/{id}', [AdminController::class, 'deleteQuestion'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requireAnyPermission('exams.delete', 'exams.manage'),
]);
$router->get('/admin/settings', [AdminController::class, 'getSettings'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('settings.view'),
]);
$router->put('/admin/settings', [AdminController::class, 'updateSettings'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('settings.update'),
]);
$router->get('/admin/audit-logs', [AdminController::class, 'auditLogs'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('audit_logs.view'),
]);
$router->get('/admin/security-events', [AdminController::class, 'securityEvents'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('audit_logs.view'),
]);
$router->get('/admin/security-analytics', [AdminController::class, 'securityAnalytics'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('audit_logs.view'),
]);

// Part 6: NETPRO AI Assistant Routes (/api/ai/* & /api/admin/ai/*)
$router->get('/ai/status', [AiChatController::class, 'status']);
$router->get('/ai/usage', [AiChatController::class, 'usage'], [AuthMiddleware::optionalAuth()]);
$router->get('/ai/conversations', [AiChatController::class, 'listConversations'], [AuthMiddleware::optionalAuth()]);
$router->post('/ai/conversations', [AiChatController::class, 'createConversation'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('ai_chat', 25, 60)]);
$router->get('/ai/conversations/{id}', [AiChatController::class, 'showConversation'], [AuthMiddleware::optionalAuth()]);
$router->patch('/ai/conversations/{id}', [AiChatController::class, 'updateConversation'], [AuthMiddleware::optionalAuth()]);
$router->delete('/ai/conversations/{id}', [AiChatController::class, 'deleteConversation'], [AuthMiddleware::optionalAuth()]);
$router->post('/ai/attachments', [AiChatController::class, 'uploadAttachment'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('ai_upload', 10, 300)]);
$router->post('/ai/feedback', [AiChatController::class, 'feedback'], [AuthMiddleware::requireAuth()]);
$router->post('/ai/chat', [AiChatController::class, 'chat'], [
    AuthMiddleware::optionalAuth(),
    RateLimitMiddleware::limit('ai_chat', 25, 60),
]);

$router->get('/admin/ai/settings', [AdminAiController::class, 'getSettings'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.manage'),
]);
$router->patch('/admin/ai/settings', [AdminAiController::class, 'updateSettings'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.manage'),
]);
$router->get('/admin/ai/usage', [AdminAiController::class, 'usage'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.usage.view'),
]);
$router->get('/admin/ai/logs', [AdminAiController::class, 'logs'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.usage.view'),
]);
$router->get('/admin/ai/knowledge', [AdminAiController::class, 'listKnowledge'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.manage'),
]);
$router->post('/admin/ai/knowledge', [AdminAiController::class, 'createKnowledge'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.manage'),
]);
$router->delete('/admin/ai/knowledge/{id}', [AdminAiController::class, 'deleteKnowledge'], [
    AuthMiddleware::requireAuth(),
    RoleMiddleware::requirePermission('ai.manage'),
]);

// 8. /api/admin/auth/* & /api/control-center/* (Part 16 Separate Admin Panel)
$router->post('/admin/auth/login', [AdminAuthController::class, 'login'], [RateLimitMiddleware::limit('admin_auth_login', 8, 900)]);
$router->post('/admin/auth/logout', [AdminAuthController::class, 'logout'], [AdminAuthMiddleware::requireAdmin()]);
$router->get('/admin/auth/me', [AdminAuthController::class, 'me'], [AdminAuthMiddleware::requireAdmin()]);
$router->post('/admin/auth/forgot-password', [AdminAuthController::class, 'forgotPassword'], [RateLimitMiddleware::limit('admin_auth_forgot', 5, 900)]);
$router->post('/admin/auth/reset-password', [AdminAuthController::class, 'resetPassword'], [RateLimitMiddleware::limit('admin_auth_reset', 5, 900)]);

$router->get('/control-center/dashboard', [ControlCenterController::class, 'dashboard'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('analytics.view'),
]);
$router->get('/control-center/users', [ControlCenterController::class, 'users'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('users.view'),
]);
$router->patch('/control-center/users/{id}/status', [ControlCenterController::class, 'updateUserStatus'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('users.suspend'),
]);
$router->delete('/control-center/users/{id}', [ControlCenterController::class, 'deleteUser'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('users.delete'),
]);
$router->get('/control-center/admins', [ControlCenterController::class, 'admins'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('admins.manage'),
]);
$router->post('/control-center/admins', [ControlCenterController::class, 'createAdmin'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('admins.manage'),
]);
$router->patch('/control-center/admins/{id}', [ControlCenterController::class, 'updateAdmin'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('admins.manage'),
]);
$router->get('/control-center/roles', [ControlCenterController::class, 'roles'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('admins.manage'),
]);
$router->get('/control-center/protocols', [ControlCenterController::class, 'protocols'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('protocols.manage'),
]);
$router->patch('/control-center/protocols/{id}', [ControlCenterController::class, 'toggleProtocol'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('protocols.manage'),
]);
$router->get('/control-center/audit-logs', [ControlCenterController::class, 'auditLogs'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('audit_logs.view'),
]);
$router->get('/control-center/security', [ControlCenterController::class, 'security'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('audit_logs.view'),
]);
$router->get('/control-center/settings', [ControlCenterController::class, 'settings'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('settings.manage'),
]);
$router->put('/control-center/settings', [ControlCenterController::class, 'updateSettings'], [
    AdminAuthMiddleware::requireAdmin(),
    AdminAuthMiddleware::requirePermission('settings.manage'),
]);

// 9. /api/bitcoin/* (Part 18 Bitcoin Learning Center & Algorithm Simulator)
$router->get('/bitcoin/overview', [BitcoinController::class, 'overview'], [AuthMiddleware::optionalAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->post('/bitcoin/progress', [BitcoinController::class, 'saveProgress'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->post('/bitcoin/bookmarks/{id}', [BitcoinController::class, 'toggleBookmark'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);
$router->get('/bitcoin/history', [BitcoinController::class, 'history'], [AuthMiddleware::requireAuth()]);
$router->post('/bitcoin/history', [BitcoinController::class, 'recordHistory'], [AuthMiddleware::requireAuth(), RateLimitMiddleware::limit('simulators_api', 60, 60)]);

$request = new Request();
CsrfMiddleware::verify($request);
$router->dispatch($request);
