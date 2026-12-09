<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Reusable input validator returning structured field errors.
 */
final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];

        foreach ($rules as $field => $ruleString) {
            $ruleList = is_array($ruleString) ? $ruleString : explode('|', $ruleString);
            $value = $data[$field] ?? null;
            $isEmpty = $value === null || (is_string($value) && trim($value) === '');

            foreach ($ruleList as $rule) {
                if ($rule === 'required' && $isEmpty) {
                    $errors[$field][] = "{$field} is required.";
                    break;
                }

                if ($isEmpty) {
                    continue;
                }

                if (!is_scalar($value)) {
                    $errors[$field][] = "{$field} must be a valid text or numeric value.";
                    break;
                }

                if ($rule === 'email' && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
                    $errors[$field][] = "Please provide a valid email address.";
                } elseif (str_starts_with($rule, 'min:')) {
                    $min = (int) substr($rule, 4);
                    if (is_scalar($value) && mb_strlen(trim((string) $value)) < $min) {
                        $errors[$field][] = "{$field} must be at least {$min} characters.";
                    }
                } elseif (str_starts_with($rule, 'max:')) {
                    $max = (int) substr($rule, 4);
                    if (is_scalar($value) && mb_strlen(trim((string) $value)) > $max) {
                        $errors[$field][] = "{$field} must not exceed {$max} characters.";
                    }
                } elseif (str_starts_with($rule, 'in:')) {
                    $allowed = explode(',', substr($rule, 3));
                    if (!in_array((string) $value, $allowed, true)) {
                        $errors[$field][] = "{$field} must be one of: " . implode(', ', $allowed) . ".";
                    }
                } elseif ($rule === 'username' && !preg_match('/^[a-zA-Z0-9_]{3,40}$/', (string) $value)) {
                    $errors[$field][] = "Username must be 3-40 alphanumeric or underscore characters.";
                } elseif ($rule === 'slug' && !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', (string) $value)) {
                    $errors[$field][] = "Slug must contain lowercase letters, numbers, and hyphens only.";
                }
            }
        }

        return $errors;
    }
}
