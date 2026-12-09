<?php

declare(strict_types=1);

/**
 * Builds a clean, production-ready deployment/ directory matching InfinityFree htdocs layout.
 * Excludes node_modules, local .env secrets, logs, tests, and dev source files.
 */

$root = dirname(__DIR__, 2);
$distDir = $root . '/fronted/dist';
$apiSrc = $root . '/api';
$backendSrc = $root . '/backend';
$dbSrc = $root . '/database';
$deployDir = $root . '/deployment';

if (!is_dir($distDir) || !is_file($distDir . '/index.html')) {
    fwrite(STDERR, "ERROR: fronted/dist/index.html missing. Run 'npm run build' inside fronted/ first.\n");
    exit(1);
}

$rmTree = static function (string $dir) use (&$rmTree): void {
    if (!is_dir($dir)) {
        return;
    }
    $items = scandir($dir);
    if ($items === false) {
        return;
    }
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $path = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($path)) {
            $rmTree($path);
        } else {
            @unlink($path);
        }
    }
    @rmdir($dir);
};

$copyTree = static function (string $src, string $dst, array $skipNames = []) use (&$copyTree): int {
    if (!is_dir($dst)) {
        mkdir($dst, 0755, true);
    }
    $count = 0;
    $items = scandir($src);
    if ($items === false) {
        return 0;
    }
    foreach ($items as $item) {
        if ($item === '.' || $item === '..' || in_array($item, $skipNames, true)) {
            continue;
        }
        $s = $src . DIRECTORY_SEPARATOR . $item;
        $d = $dst . DIRECTORY_SEPARATOR . $item;
        if (is_dir($s)) {
            $count += $copyTree($s, $d, $skipNames);
        } else {
            copy($s, $d);
            $count++;
        }
    }
    return $count;
};

// Clean previous deployment directory safely
$rmTree($deployDir);
mkdir($deployDir, 0755, true);

$fileCount = 0;

// 1. deployment/frontend/ (clean Vite production build)
$fileCount += $copyTree($distDir, $deployDir . '/frontend');

// 2. deployment/.htaccess, robots.txt, sitemap.xml at deployment root for direct htdocs upload visibility
foreach (['.htaccess', 'robots.txt', 'sitemap.xml'] as $rootAsset) {
    if (is_file($distDir . '/' . $rootAsset)) {
        copy($distDir . '/' . $rootAsset, $deployDir . '/' . $rootAsset);
        $fileCount++;
    }
}

// 3. deployment/api/
$fileCount += $copyTree($apiSrc, $deployDir . '/api');

// 4. deployment/backend/ (src, config templates, .htaccess, empty storage/logs — NO .env, NO tests, NO logs)
mkdir($deployDir . '/backend', 0755, true);
copy($backendSrc . '/.htaccess', $deployDir . '/backend/.htaccess');
$fileCount++;
$fileCount += $copyTree($backendSrc . '/src', $deployDir . '/backend/src');
$fileCount += $copyTree($backendSrc . '/config', $deployDir . '/backend/config', ['production.php']);
mkdir($deployDir . '/backend/storage/logs', 0755, true);
file_put_contents($deployDir . '/backend/storage/logs/.gitkeep', '');
$fileCount++;

// 5. deployment/uploads/ (hardened .htaccess + empty avatars dir)
mkdir($deployDir . '/uploads/avatars', 0755, true);
if (is_file($root . '/uploads/.htaccess')) {
    copy($root . '/uploads/.htaccess', $deployDir . '/uploads/.htaccess');
    $fileCount++;
}
file_put_contents($deployDir . '/uploads/avatars/.gitkeep', '');
$fileCount++;

// 6. deployment/config/ (production env & PHP array templates)
mkdir($deployDir . '/config', 0755, true);
copy($backendSrc . '/.env.example', $deployDir . '/config/.env.production.example');
copy($backendSrc . '/config/production.example.php', $deployDir . '/config/production.example.php');
if (is_file($root . '/fronted/.env.example')) {
    copy($root . '/fronted/.env.example', $deployDir . '/config/frontend.env.example');
    $fileCount++;
}
$fileCount += 2;

// 7. deployment/database/ (production schema, migrations, clean curriculum backup)
mkdir($deployDir . '/database/backups', 0755, true);
if (is_file($dbSrc . '/production_schema.sql')) {
    copy($dbSrc . '/production_schema.sql', $deployDir . '/database/production_schema.sql');
    $fileCount++;
}
if (is_file($dbSrc . '/backups/production_seed_curriculum.sql')) {
    copy($dbSrc . '/backups/production_seed_curriculum.sql', $deployDir . '/database/backups/production_seed_curriculum.sql');
    $fileCount++;
}
$fileCount += $copyTree($dbSrc . '/migrations', $deployDir . '/database/migrations');

// 8. Check max file size against InfinityFree 10 MB limit
$maxFileBytes = 0;
$maxFileName = '';
$iter = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($deployDir, FilesystemIterator::SKIP_DOTS));
foreach ($iter as $fileInfo) {
    if ($fileInfo->isFile() && $fileInfo->getSize() > $maxFileBytes) {
        $maxFileBytes = $fileInfo->getSize();
        $maxFileName = str_replace($deployDir . DIRECTORY_SEPARATOR, '', $fileInfo->getPathname());
    }
}

echo "DEPLOY_FILES={$fileCount} MAX_FILE={$maxFileName} MAX_BYTES={$maxFileBytes}" . PHP_EOL;
