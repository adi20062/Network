<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Lightweight REST router supporting GET, POST, PUT, PATCH, DELETE and middleware chains.
 */
final class Router
{
    /** @var array<int, array{method: string, pattern: string, handler: callable, middleware: array}> */
    private array $routes = [];

    public function add(string $method, string $path, callable $handler, array $middleware = []): void
    {
        $pattern = preg_replace('#\{([a-zA-Z0-9_]+)\}#', '(?P<$1>[^/]+)', $path);
        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => '#^' . $pattern . '$#',
            'handler' => $handler,
            'middleware' => $middleware,
        ];
    }

    public function get(string $path, callable $handler, array $middleware = []): void
    {
        $this->add('GET', $path, $handler, $middleware);
    }

    public function post(string $path, callable $handler, array $middleware = []): void
    {
        $this->add('POST', $path, $handler, $middleware);
    }

    public function put(string $path, callable $handler, array $middleware = []): void
    {
        $this->add('PUT', $path, $handler, $middleware);
    }

    public function patch(string $path, callable $handler, array $middleware = []): void
    {
        $this->add('PATCH', $path, $handler, $middleware);
    }

    public function delete(string $path, callable $handler, array $middleware = []): void
    {
        $this->add('DELETE', $path, $handler, $middleware);
    }

    public function dispatch(Request $request): void
    {
        $method = $request->method();
        $path = $request->path();
        $allowedMethods = [];

        foreach ($this->routes as $route) {
            $isMatch = preg_match($route['pattern'], $path, $matches) === 1;
            if (!$isMatch) {
                continue;
            }

            $allowedMethods[] = $route['method'];
            if ($route['method'] === 'GET' && !in_array('HEAD', $allowedMethods, true)) {
                $allowedMethods[] = 'HEAD';
            }

            $methodMatches = $route['method'] === $method || ($method === 'HEAD' && $route['method'] === 'GET');
            if (!$methodMatches) {
                continue;
            }

            $params = [];
            foreach ($matches as $key => $value) {
                if (is_string($key)) {
                    $params[$key] = rawurldecode($value);
                }
            }
            $request->setParams($params);

            foreach ($route['middleware'] as $mw) {
                $mw($request);
            }

            ($route['handler'])($request);
            return;
        }

        if (!empty($allowedMethods)) {
            $allowHeader = implode(', ', array_values(array_unique($allowedMethods)));
            if (!headers_sent()) {
                header("Allow: {$allowHeader}");
            }
            Response::error("Method {$method} not allowed for {$path}.", 405, null, 'METHOD_NOT_ALLOWED');
        }

        Response::error("Endpoint not found: {$method} {$path}", 404, null, 'NOT_FOUND');
    }
}
