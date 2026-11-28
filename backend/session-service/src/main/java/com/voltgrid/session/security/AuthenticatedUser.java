package com.voltgrid.session.security;

public record AuthenticatedUser(
        Long userId,
        String email,
        String role
) {
}
