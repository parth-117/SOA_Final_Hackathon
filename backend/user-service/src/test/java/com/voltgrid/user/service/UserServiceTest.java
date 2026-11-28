package com.voltgrid.user.service;

import com.voltgrid.user.dto.AuthResponse;
import com.voltgrid.user.dto.LoginRequest;
import com.voltgrid.user.dto.RegisterRequest;
import com.voltgrid.user.entity.Role;
import com.voltgrid.user.entity.User;
import com.voltgrid.user.exception.DuplicateResourceException;
import com.voltgrid.user.repository.UserRepository;
import com.voltgrid.user.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private UserService userService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = new JwtService("Vm9sdEdyaWRJbmZyYXN0cnVjdHVyZVN1cGVyU2VjcmV0S2V5MjAyNlByb2R1Y3Rpb25SYWRpb0dyaWQ=", 3600000L);
        userService = new UserService(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void registerShouldEncodePasswordAndReturnJwt() {
        RegisterRequest req = new RegisterRequest("Alex Rider", "alex@voltgrid.io", "secret123", null);
        when(userRepository.existsByEmail("alex@voltgrid.io")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setUserId(1L);
            return u;
        });

        AuthResponse response = userService.register(req);

        assertThat(response.token()).isNotBlank();
        assertThat(response.user().role()).isEqualTo(Role.USER);
        assertThat(response.user().email()).isEqualTo("alex@voltgrid.io");
    }

    @Test
    void registerShouldRejectDuplicateEmail() {
        RegisterRequest req = new RegisterRequest("Alex Rider", "alex@voltgrid.io", "secret123", Role.USER);
        when(userRepository.existsByEmail("alex@voltgrid.io")).thenReturn(true);

        assertThatThrownBy(() -> userService.register(req))
                .isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void loginShouldFailOnWrongPassword() {
        User existing = new User(1L, "Alex", "alex@voltgrid.io", passwordEncoder.encode("correct123"), Role.USER);
        when(userRepository.findByEmail("alex@voltgrid.io")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> userService.login(new LoginRequest("alex@voltgrid.io", "wrongpass")))
                .isInstanceOf(BadCredentialsException.class);
    }
}
