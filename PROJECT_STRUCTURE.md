# Project Structure — Netprotocol Explorer Pro

```
c:\xampp\htdocs\Netprotocol\
├── api/
│   ├── .htaccess                  # Apache mod_rewrite front-controller rule
│   └── index.php                  # Entry point delegating /api/* to backend/src/bootstrap.php
├── backend/
│   ├── .env                       # Local environment config (gitignored)
│   ├── .env.example               # Template environment configuration
│   ├── config/
│   │   └── config.php             # Application, DB, session, and mail config loader
│   ├── public/
│   │   └── index.php              # Entry point for PHP built-in server (php -S)
│   ├── scripts/
│   │   └── migrate.php            # Idempotent SQL migration & seed runner
│   └── src/
│       ├── bootstrap.php          # PSR-4 autoloader, middleware init, REST route table
│       ├── Controllers/
│       │   ├── AdminController.php
│       │   ├── AuthController.php
│       │   ├── ExamController.php
│       │   ├── LanguageController.php
│       │   ├── LearningController.php
│       │   ├── ProjectController.php
│       │   ├── ProtocolController.php
│       │   ├── TechnologyController.php
│       │   ├── ToolController.php
│       │   └── UserController.php
│       ├── Core/
│       │   ├── AuthContext.php
│       │   ├── Database.php
│       │   ├── Env.php
│       │   ├── ErrorHandler.php
│       │   ├── Request.php
│       │   ├── Response.php
│       │   ├── Router.php
│       │   ├── SessionManager.php
│       │   └── Validator.php
│       ├── Middleware/
│       │   ├── AuthMiddleware.php
│       │   ├── CorsMiddleware.php
│       │   ├── RateLimitMiddleware.php
│       │   └── RoleMiddleware.php
│       └── Services/
│           ├── ActivityLogger.php
│           ├── AuthService.php
│           ├── CatalogService.php
│           └── ProtocolService.php
├── database/
│   ├── database.sql               # Full standalone schema DDL
│   ├── seed.sql                   # Full standalone seed data
│   └── migrations/
│       ├── 001_initial_schema.sql
│       └── 002_seed_core_data.sql
├── fronted/                       # React 19 + Vite + Tailwind CSS v4 frontend (JS/JSX only)
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── common/
│       │   │   ├── ErrorBoundary.jsx
│       │   │   └── ProtectedRoute.jsx
│       │   ├── layout/
│       │   │   ├── AppShell.jsx
│       │   │   ├── Footer.jsx
│       │   │   ├── Navbar.jsx
│       │   │   └── Sidebar.jsx
│       │   └── ui/
│       │       ├── Badge.jsx
│       │       ├── ChartCard.jsx
│       │       ├── CodeBlock.jsx
│       │       ├── DashboardCard.jsx
│       │       ├── DataTable.jsx
│       │       ├── EmptyState.jsx
│       │       ├── FilterBar.jsx
│       │       ├── Modal.jsx
│       │       ├── Pagination.jsx
│       │       ├── ProtocolCard.jsx
│       │       ├── SearchInput.jsx
│       │       └── Skeleton.jsx
│       ├── context/
│       │   ├── AuthContext.jsx
│       │   ├── ThemeContext.jsx
│       │   └── ToastContext.jsx
│       ├── pages/
│       │   ├── AdminPage.jsx
│       │   ├── BookmarksPage.jsx
│       │   ├── CatalogPage.jsx
│       │   ├── DashboardPage.jsx
│       │   ├── ExamsPage.jsx
│       │   ├── ProtocolDetailPage.jsx
│       │   ├── ProtocolsPage.jsx
│       │   ├── ProjectsPage.jsx
│       │   ├── SettingsPage.jsx
│       │   └── auth/
│       │       ├── ForgotPasswordPage.jsx
│       │       ├── LoginPage.jsx
│       │       ├── RegisterPage.jsx
│       │       ├── ResetPasswordPage.jsx
│       │       └── VerifyEmailPage.jsx
│       └── services/
│           ├── api.js
│           ├── authApi.js
│           └── platformApi.js
├── AUDIT_REPORT.md
├── API_DOCUMENTATION.md
├── DATABASE.md
├── ENVIRONMENT_SETUP.md
├── INSTALLATION.md
└── README.md
```
