package com.voltgrid.user.security;

import com.voltgrid.user.entity.Role;
import com.voltgrid.user.entity.User;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String TEST_SECRET = "Vm9sdEdyaWRJbmZyYXN0cnVjdHVyZVN1cGVyU2VjcmV0S2V5MjAyNlByb2R1Y3Rpb25SYWRpb0dyaWQ=";

    @Test
    void shouldGenerateAndValidateJwtTokenWithClaims() {
        JwtService jwtService = new JwtService(TEST_SECRET, 3600000L);
        User user = new User(42L, "Alice EV", "alice@voltgrid.io", "hashed", Role.ADMIN);

        String token = jwtService.generateToken(user);

        assertThat(jwtService.isTokenValid(token)).isTrue();
        Claims claims = jwtService.extractAllClaims(token);
        assertThat(claims.getSubject()).isEqualTo("alice@voltgrid.io");
        assertThat(claims.get("userId", Number.class).longValue()).isEqualTo(42L);
        assertThat(claims.get("role", String.class)).isEqualTo("ADMIN");
    }

    @Test
    void shouldRejectInvalidToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 3600000L);
        assertThat(jwtService.isTokenValid("invalid.jwt.token")).isFalse();
    }
}
