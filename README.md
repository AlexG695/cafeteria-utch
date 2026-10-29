# SIGSU - Sistema Integral de Gestión de Servicios Universitarios
**Backend Monolítico Modular en Capas con Spring Boot 3.3.x y Java 21**

Proyecto backend robusto, modular y resiliente para la gestión de trámites universitarios institucionales (SIGSU), implementado bajo las especificaciones de arquitectura en capas y dominio estricto en inglés.

---

## 1. Stack Tecnológico

- **Lenguaje:** Java 21 (LTS)
- **Framework:** Spring Boot 3.3.5
- **Persistencia:** Spring Data JPA + Hibernate (Estrategia de herencia `InheritanceType.JOINED`)
- **Seguridad:** Spring Security 6.x + Stateless JWT (`io.jsonwebtoken:jjwt` 0.12.6) + `BCryptPasswordEncoder`
- **Validación:** Hibernate Validator (`spring-boot-starter-validation`)
- **Mensajería & Notificaciones:** Spring Boot Mail (`JavaMailSender`) con modo de simulación y resiliencia ante fallos SMTP
- **Base de Datos:** PostgreSQL 16 (`sigsu_db`)
- **Contenedores:** Docker / Docker Compose (`docker-compose.yml`)
- **Herramienta de Construcción:** Maven

---

## 2. Estructura Estricta de 9 Paquetes (`mx.edu.utch.sigsu`)

```text
mx.edu.utch.sigsu
├── domain/                  # Entidades JPA y Enums (User, Student, AreaManager, Administrator, Area, ServiceCategory, ServiceRequest, RequestHistory, Notification, RequestStatus)
├── persistence/             # Interfaces JpaRepository para todas las entidades de dominio
├── security/                # JWT Token Provider, UserDetailsService, UserPrincipal, Filtros y SecurityConfig
├── requests/                # ServiceRequestService (Lógica transaccional de registro y cambios de estado)
├── catalog/                 # CatalogService (Consulta de categorías de servicio activas)
├── administration/          # AdminService y DataInitializer (Carga inicial automática de datos)
├── traceability/            # TraceabilityService (Auditoría de estados e historial de solicitudes)
├── notifications/           # NotificationService (Manejo resiliente de notificaciones y alertas)
├── presentation/            # Controladores REST, GlobalExceptionHandler y excepciones personalizadas
│   └── dto/                 # DTOs de Request y Response tipados para la API
└── SigsuApplication.java    # Clase principal con el método main
```

---

## 3. Modelo de Dominio y Herencia JPA

```
                       ┌─────────────────────────┐
                       │       User (JOINED)     │
                       ├─────────────────────────┤
                       │ id: Long                │
                       │ fullName: String        │
                       │ email: String           │
                       │ passwordHash: String    │
                       │ active: Boolean         │
                       └────────────┬────────────┘
                                    │
         ┌──────────────────────────┼─────────────────────────┐
         │                          │                         │
┌────────┴──────────────┐ ┌─────────┴────────────┐ ┌──────────┴─────────────┐
│       Student         │ │     AreaManager      │ │     Administrator      │
├───────────────────────┤ ├──────────────────────┤ ├────────────────────────┤
│ studentIdNumber: String│ │ employeeNumber: String │ │ (Admin Privileges)     │
│ [ROLE_STUDENT]        │ │ area: Area           │ │ [ROLE_ADMIN]           │
└───────────────────────┘ │ [ROLE_AREA_MANAGER]  │ └────────────────────────┘
                          └──────────────────────┘
```

---

## 4. Usuarios y Datos Precargados (`DataInitializer`)

Al iniciar la aplicación con la base de datos limpia, se inicializan automáticamente:

### Áreas:
1. `Student Services` (Servicios Escolares)
2. `Finance and Scholarships` (Finanzas y Becas)

### Categorías de Servicio:
1. `Enrollment Verification` (`active = true`, Área: `Student Services`)
2. `Official Study Certificate` (`active = true`, Área: `Student Services`)
3. `Legacy Archive Request` (`active = false`, Área: `Student Services` — para pruebas de rechazo)

### Cuentas de Usuario (Contraseña compartida: `Sigsu2026*`):
| Rol | Nombre Completo | Correo Institucional | Identificador |
|---|---|---|---|
| **Estudiante** (`ROLE_STUDENT`) | Jose Alejandro Garcia Alvidrez | `alex.garcia@utch.edu.mx` | Matrícula: `22041055` |
| **Responsable de Área** (`ROLE_AREA_MANAGER`) | Dania Marquez Perez | `dania.marquez@utch.edu.mx` | No. Empleado: `EMP-9042` (Área: `Student Services`) |
| **Administrador** (`ROLE_ADMIN`) | Alan Adrian Ramos Ortega | `alan.ramos@utch.edu.mx` | Administrador General |

---

## 5. Puesta en Marcha

### Paso 1: Levantar PostgreSQL con Docker Compose
```bash
docker compose up -d
# O con podman:
podman-compose up -d
```

### Paso 2: Compilar el proyecto
```bash
mvn clean compile
```

### Paso 3: Ejecutar pruebas unitarias e integración
```bash
mvn test
```

### Paso 4: Iniciar la aplicación backend
```bash
mvn spring-boot:run
```
La aplicación arrancará en `http://localhost:8080`.

---

## 6. Los 5 Escenarios de Prueba en Postman y cURL

Puedes ejecutar automáticamente todos los escenarios con el script provisto:
```bash
./test_scenarios.sh
```

O importar en Postman el archivo:
- `SIGSU_Postman_Collection.json`

A continuación se detallan los comandos cURL directos:

### Escenario 1: Autenticación (Login)
#### 1.1 Login de Estudiante
```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alex.garcia@utch.edu.mx",
    "password": "Sigsu2026*"
  }'
```
**Respuesta esperada (200 OK):**
```json
{
  "token": "eyJhbGciOi...",
  "email": "alex.garcia@utch.edu.mx",
  "fullName": "Jose Alejandro Garcia Alvidrez",
  "role": "ROLE_STUDENT",
  "userId": 1
}
```

#### 1.2 Login de Responsable de Área
```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "dania.marquez@utch.edu.mx",
    "password": "Sigsu2026*"
  }'
```

---

### Escenario 2: Consulta del Catálogo de Categorías Activas
```bash
curl -X GET http://localhost:8080/api/catalog/categories \
  -H "Authorization: Bearer <TOKEN_ESTUDIANTE>"
```
**Respuesta esperada (200 OK):**
```json
[
  {
    "id": 1,
    "name": "Enrollment Verification",
    "description": "Official document verifying active enrollment in current academic term",
    "active": true,
    "responsibleAreaName": "Student Services"
  },
  {
    "id": 2,
    "name": "Official Study Certificate",
    "description": "Certified academic transcripts and study certificates for scholarship and transfer purposes",
    "active": true,
    "responsibleAreaName": "Student Services"
  }
]
```

---

### Escenario 3: Registro de Solicitud de Trámite (201 Created)
```bash
curl -i -X POST http://localhost:8080/api/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN_ESTUDIANTE>" \
  -d '{
    "categoryId": 2,
    "description": "Requesting official study certificate with current term grades for scholarship application."
  }'
```
**Respuesta esperada (201 Created):**
```json
{
  "id": 1,
  "folio": "SIGSU-8F4A2C19",
  "studentIdNumber": "22041055",
  "categoryName": "Official Study Certificate",
  "assignedArea": "Student Services",
  "status": "REGISTERED",
  "createdAt": "2026-10-28T21:20:55",
  "initialTraceabilityRecorded": true,
  "notificationDeliveryStatus": "SENT"
}
```

---

### Escenario 4: Rechazo por Categoría Inactiva o Error de Validación (400 Bad Request)
```bash
curl -i -X POST http://localhost:8080/api/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN_ESTUDIANTE>" \
  -d '{
    "categoryId": 3,
    "description": "Requesting archived legacy document"
  }'
```
**Respuesta esperada (400 Bad Request):**
```json
{
  "timestamp": "2026-10-28T21:21:00",
  "status": 400,
  "error": "Bad Request - Validation Error",
  "messages": [
    "categoryId: Selected service category does not exist or is inactive"
  ]
}
```

---

### Escenario 5: Actualización de Estado (200 OK) y Consulta de Historial (200 OK)
#### 5.1 Cambio de Estado a `IN_PROGRESS` (Por Responsable de Área o Admin)
```bash
curl -i -X PATCH http://localhost:8080/api/requests/1/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN_AREA_MANAGER>" \
  -d '{
    "newStatus": "IN_PROGRESS",
    "comment": "Academic record validated in school system; pending director signature."
  }'
```
**Respuesta esperada (200 OK):**
```json
{
  "id": 1,
  "folio": "SIGSU-8F4A2C19",
  "studentIdNumber": "22041055",
  "categoryName": "Official Study Certificate",
  "assignedArea": "Student Services",
  "status": "IN_PROGRESS",
  "createdAt": "2026-10-28T21:20:55",
  "initialTraceabilityRecorded": true,
  "notificationDeliveryStatus": "SENT"
}
```

#### 5.2 Consulta de Historial de Trazabilidad
```bash
curl -X GET http://localhost:8080/api/requests/1/history \
  -H "Authorization: Bearer <TOKEN_ESTUDIANTE>"
```
**Respuesta esperada (200 OK):**
```json
[
  {
    "id": 1,
    "changedAt": "2026-10-28T21:20:55",
    "previousStatus": null,
    "newStatus": "REGISTERED",
    "comment": "Initial service request registered by student",
    "performedBy": "Jose Alejandro Garcia Alvidrez (ROLE_STUDENT)"
  },
  {
    "id": 2,
    "changedAt": "2026-10-28T21:21:01",
    "previousStatus": "REGISTERED",
    "newStatus": "IN_PROGRESS",
    "comment": "Academic record validated in school system; pending director signature.",
    "performedBy": "Dania Marquez Perez (ROLE_AREA_MANAGER)"
  }
]
```

#### 5.3 Consulta de Solicitudes Asignadas al Área
```bash
curl -X GET http://localhost:8080/api/requests/area/1 \
  -H "Authorization: Bearer <TOKEN_AREA_MANAGER>"
```
