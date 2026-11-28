package com.voltgrid.user.security;

public record AuthenticatedUser(
        Long userId,
        String email,
        String role
) {
}
