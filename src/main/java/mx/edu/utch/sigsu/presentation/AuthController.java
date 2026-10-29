package mx.edu.utch.sigsu.presentation;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.presentation.dto.LoginRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.LoginResponseDTO;
import mx.edu.utch.sigsu.security.JwtTokenProvider;
import mx.edu.utch.sigsu.security.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;

    @PostMapping("/login")
    public ResponseEntity<LoginResponseDTO> login(@Valid @RequestBody LoginRequestDTO request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();

        String token = jwtTokenProvider.generateToken(
                principal.getId(),
                principal.getEmail(),
                principal.getFullName(),
                principal.getRole()
        );

        LoginResponseDTO response = LoginResponseDTO.builder()
                .token(token)
                .email(principal.getEmail())
                .fullName(principal.getFullName())
                .role(principal.getRole())
                .userId(principal.getId())
                .build();

        return ResponseEntity.ok(response);
    }
}
