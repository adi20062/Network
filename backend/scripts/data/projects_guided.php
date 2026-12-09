<?php

declare(strict_types=1);

/**
 * 6 Guided Full-Stack Projects for Web Development Lab & Projects Module.
 */

return [
    [
        'title' => 'Student Management System (Full-Stack CRUD)',
        'slug' => 'student-management-system',
        'difficulty' => 'Beginner',
        'estimated_hours' => 6.0,
        'protocols_covered' => 'HTTP/REST, JSON, MySQL PDO',
        'summary' => 'Build a complete student enrollment, course tracking, and search portal using React JSX, PHP PDO, and normalized MySQL tables.',
        'objectives' => 'Master REST endpoint design, pagination, input validation, foreign-key constraints, and React DataTable state.',
        'milestones_json' => json_encode([
            'Design normalized students, courses, and enrollments SQL tables',
            'Implement PHP REST endpoints with PDO prepared statements',
            'Build searchable React table and Create/Edit modal',
            'Add server-side validation and toast error handling',
        ]),
        'starter_repo_notes' => 'Follow the React -> Fetch API -> PHP Controller -> PDO -> MySQL pattern.',
    ],
    [
        'title' => 'Session & RBAC Authentication System',
        'slug' => 'authentication-system',
        'difficulty' => 'Intermediate',
        'estimated_hours' => 5.5,
        'protocols_covered' => 'HTTPS, PHP Sessions, RBAC, Bcrypt',
        'summary' => 'Implement hardened registration, login, session regeneration, password reset tokens, and role-based route protection.',
        'objectives' => 'Understand HttpOnly cookies, SameSite policies, password_hash, SHA-256 reset tokens, and RBAC middleware.',
        'milestones_json' => json_encode([
            'Create users, roles, user_roles, and password_resets tables',
            'Configure hardened PHP session cookies and regeneration on login',
            'Implement DB-backed rate limiting on login attempts',
            'Build ProtectedRoute and AuthContext in React',
        ]),
        'starter_repo_notes' => 'Never store plaintext tokens or expose password_hash in JSON responses.',
    ],
    [
        'title' => 'Modular REST API Application',
        'slug' => 'rest-api-application',
        'difficulty' => 'Intermediate',
        'estimated_hours' => 5.0,
        'protocols_covered' => 'HTTP/1.1, REST, JSON, CORS',
        'summary' => 'Architect a clean PHP REST router with middleware pipelines, centralized error handling, filtering, and pagination.',
        'objectives' => 'Separate HTTP routing, validation, business services, and PDO queries into maintainable modules.',
        'milestones_json' => json_encode([
            'Implement dynamic path parameter router (/items/{id})',
            'Build centralized JSON Response and ErrorHandler classes',
            'Add CORS allowlist and pagination metadata',
            'Verify CRUD flows via API Playground and cURL',
        ]),
        'starter_repo_notes' => 'Return consistent {success, message, data} envelopes across every route.',
    ],
    [
        'title' => 'Full-Stack Technical Blog Application',
        'slug' => 'blog-application',
        'difficulty' => 'Beginner',
        'estimated_hours' => 4.5,
        'protocols_covered' => 'HTTP, REST, XSS Defense, SQL Joins',
        'summary' => 'Create an editorial technical blog supporting markdown/code articles, category tags, comments, and author permissions.',
        'objectives' => 'Practice many-to-many tag joins, slug routing, safe output rendering (XSS prevention), and author ownership checks.',
        'milestones_json' => json_encode([
            'Schema for posts, categories, tags, and comments',
            'Public read endpoints + author-only edit/delete checks',
            'React article reader with CodeBlock syntax view',
            'Sanitize inputs and verify IDOR protection',
        ]),
        'starter_repo_notes' => 'Verify post ownership on the PHP server before executing UPDATE or DELETE.',
    ],
    [
        'title' => 'Learning Management System (LMS)',
        'slug' => 'learning-management-system',
        'difficulty' => 'Advanced',
        'estimated_hours' => 8.0,
        'protocols_covered' => 'HTTP, REST, SQL Aggregations, RBAC',
        'summary' => 'Build an online course platform with lesson completion tracking, instructor authoring, and server-graded quizzes.',
        'objectives' => 'Implement progress percentages, streak calculations, secure quiz grading without leaking answer keys, and analytics.',
        'milestones_json' => json_encode([
            'Model modules, lessons, learning_progress, and quiz attempts',
            'Implement server-side quiz grading and explanation delivery',
            'Build student progress dashboard and instructor editor',
            'Add activity logging and completion certificates',
        ]),
        'starter_repo_notes' => 'Keep correct_option flags strictly on the PHP backend until attempt submission.',
    ],
    [
        'title' => 'Network Monitoring & Telemetry Dashboard',
        'slug' => 'network-monitoring-dashboard',
        'difficulty' => 'Advanced',
        'estimated_hours' => 7.0,
        'protocols_covered' => 'HTTP, SSE/Polling, ICMP/DNS Concepts, SQL',
        'summary' => 'Develop a telemetry dashboard tracking simulated host latency, uptime events, alert thresholds, and incident logs.',
        'objectives' => 'Visualize time-series metrics, design alert rules, optimize indexed SQL log queries, and export audit reports.',
        'milestones_json' => json_encode([
            'Create monitored_nodes and telemetry_events tables',
            'Build aggregation endpoints for uptime and latency charts',
            'Implement React dashboard cards and threshold alerts',
            'Add incident acknowledgement workflow in MySQL',
        ]),
        'starter_repo_notes' => 'Use indexed timestamp queries and clear simulation labels for synthetic probes.',
    ],
];
