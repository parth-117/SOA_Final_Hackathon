package com.voltgrid.billing.security;

public record AuthenticatedUser(
        Long userId,
        String email,
        String role
) {
}
