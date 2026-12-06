# Boarding Desk - Bus Travel Booking Management System

Spring Boot 3 REST API + MySQL, with a Bootstrap 5 / Vanilla JS front end served from `src/main/resources/static/`.

**Live Demo:** https://springboot-n0qu.onrender.com/ *(Render + Railway MySQL)*

## Screenshots

| Home Dashboard | Validation & Seat Map | Boarding Pass |
|---|---|---|
| ![Home Dashboard](docs/screenshots/home-dashboard.jpg) | ![Validation & Seat Map](docs/screenshots/booking-validation.png) | ![Boarding Pass](docs/screenshots/boarding-pass.jpg) |

## Run it

**Requirements:** JDK 17 or newer, Maven 3.8+, MySQL 8 (local or hosted). Internet access is needed on first run for Maven dependencies and the Bootstrap CDN.

### Option A - Local MySQL
1. Start MySQL. The database `BusBookings` is created automatically (`createDatabaseIfNotExist=true`).
2. Set the database environment variables (do not hardcode credentials in `application.properties`):
   `DB_USERNAME`, `DB_PASSWORD`, and optionally `DB_URL` (defaults to `jdbc:mysql://localhost:3306/BusBookings?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC`).
3. From this folder run:
   ```
   mvn spring-boot:run -Dspring-boot.run.profiles=local
   ```
4. Open **http://localhost:8080**
   (Opening `static/index.html` directly from disk also works as long as the Spring Boot app is running on port 8080; the page then calls `http://localhost:8080` and CORS is enabled for `/api/**`.)

### Option B - Render / Hosted MySQL
Set the following environment variables in your Render Web Service:
- `DB_URL`: `jdbc:mysql://<host>:<port>/BusBookings?useSSL=true&allowPublicKeyRetrieval=true&serverTimezone=UTC`
- `DB_USERNAME`: your MySQL username
- `DB_PASSWORD`: your MySQL password
- `PORT`: provided automatically by Render (defaults to `10000`)

### IDE (Spring Tools / Eclipse)
Import as a Maven project and run `BusBookingApplication` with `DB_USERNAME` and `DB_PASSWORD` set in the Run Configuration environment variables.

On first start with an empty table, demo tickets are inserted only if `app.seed.enabled=true` is configured.

## Database

Database `BusBookings`, table `BusBookings` (created by Hibernate; also in `database/schema.sql`):

| Column | Type | Constraint |
|---|---|---|
| BookingID | INT | PK, AUTO_INCREMENT |
| PassengerName | VARCHAR(100) | NOT NULL |
| BusNumber | VARCHAR(20) | NOT NULL |
| Source | VARCHAR(50) | NOT NULL |
| Destination | VARCHAR(50) | NOT NULL |
| TravelDate | DATE | NOT NULL |
| SeatNumber | INT | NOT NULL |
| TicketFare | DECIMAL(10,2) | NOT NULL |

A unique key on `(BusNumber, TravelDate, SeatNumber)` backs up the duplicate-seat rule at database level.

## REST API (`/api/v1/bus-bookings`)

| Operation | Method | Path | Input | Output | Status |
|---|---|---|---|---|---|
| TicketAdd | POST | `/api/v1/bus-bookings` | Body: BusBookingDTO | BusBookingDTO | 201 |
| TicketDisplay | GET | `/api/v1/bus-bookings` | none | List<BusBookingDTO> | 200 |
| TicketGetById | GET | `/api/v1/bus-bookings/{id}` | Path: id | BusBookingDTO | 200 |
| TicketUpdate | PUT | `/api/v1/bus-bookings/{id}` | Path: id, Body: DTO | BusBookingDTO | 200 |
| TicketCancel | DELETE | `/api/v1/bus-bookings/{id}` | Path: id | none | 204 |
| Rep: Route | GET | `/api/v1/bus-bookings/reports/route?source=&dest=` | Query | List<BusBookingDTO> | 200 |
| Rep: Date | GET | `/api/v1/bus-bookings/reports/date?travelDate=yyyy-MM-dd` | Query | List<BusBookingDTO> | 200 |
| Rep: Passenger | GET | `/api/v1/bus-bookings/reports/passenger?passengerName=` | Query | List<BusBookingDTO> | 200 |

Two extra read-only endpoints power the page: `GET /reports/summary` (header numbers) and `GET /seats?busNumber=&travelDate=&excludeId=` (taken seats for the seat map).

**Errors** return JSON: `{ timestamp, status, error, message, fieldErrors }`.
`400` validation problem, `404` booking not found, `409` seat already taken.

### Business rules (BusBookingServiceImpl)
- Source and destination must differ (case-insensitive).
- Seat number in the range 1 to 50.
- Travel date must be today or later.
- Fare must be greater than 0.
- A seat can be sold only once per bus per travel date (bus numbers are stored upper-case and trimmed). Editing a ticket may keep its own seat.

### Quick tests (curl)
```bash
# create (use a future date)
curl -i -X POST localhost:8080/api/v1/bus-bookings -H "Content-Type: application/json" \
  -d '{"passengerName":"Asha Rao","busNumber":"KA-19-F-5555","source":"Mangaluru","destination":"Mysuru","travelDate":"2027-01-15","seatNumber":10,"ticketFare":700}'

curl -i localhost:8080/api/v1/bus-bookings
curl -i localhost:8080/api/v1/bus-bookings/1
curl -i "localhost:8080/api/v1/bus-bookings/reports/route?source=mangaluru&dest=bengaluru"
curl -i "localhost:8080/api/v1/bus-bookings/reports/passenger?passengerName=ananya%20shetty"
curl -i -X DELETE localhost:8080/api/v1/bus-bookings/1        # 204
curl -i localhost:8080/api/v1/bus-bookings/9999                # 404
```
Repeat the same POST to see the `409` duplicate-seat error; send `"seatNumber":51` to see a `400`.

## Project layout
```
src/main/java/com/busbooking
  controller/  BusBookingController          (Layer 1 - REST)
  service/     BusBookingService + Impl      (Layer 2 - rules)
  repository/  BusRepository                 (Layer 3 - Spring Data JPA)
  model/       BusBooking                    (Layer 3 - @Entity)
  dto/         BusBookingDTO, BookingSummaryDTO
  exception/   error types + GlobalExceptionHandler
  config/      DemoDataSeeder
src/main/resources
  application.properties, application-local.properties
  static/index.html, static/css/style.css, static/js/app.js
database/schema.sql
docs/screenshots/   <- put your lab screenshots here
```

## Screenshots to capture for submission
1. Home page with the ticket table and header numbers.
2. The booking modal with the seat map (some seats taken).
3. A validation error (e.g. same source and destination).
4. The boarding pass after a booking.
5. Each report: route, date, passenger.
6. `SELECT * FROM BusBookings;` in MySQL Workbench / CLI.
7. Postman or curl output for the 201, 204, 400, 404 cases.
