# Boarding Desk — Bus Travel Booking Management System

A full-stack **Bus Travel Booking Management System** built with **Spring Boot 3 (Java 17)**, **Spring Data JPA**, **MySQL**, and a **Bootstrap 5 / Vanilla JavaScript** frontend.

## Live Deployment

- **App URL:** https://springboot-n0qu.onrender.com/
- **Backend Hosting:** Render (Docker)
- **Database Hosting:** Railway (MySQL)

> Note: Hosted on Render's free tier, so the first request after inactivity may take ~50 seconds to wake up.

---

## Screenshots

### Dashboard & Ticket List
![Boarding Desk Home Dashboard](bus-booking-system/docs/screenshots/home-dashboard.jpg)

### Booking Modal, Live Seat Map & Passenger Name Validation
![Book a Ticket Modal with Letters-Only Validation](bus-booking-system/docs/screenshots/booking-validation.png)

### Confirmed Boarding Pass
![Boarding Pass Preview](bus-booking-system/docs/screenshots/boarding-pass.jpg)

---

## Features

- **Full Booking CRUD**: Add, view, edit, and cancel bus tickets via REST API (`/api/v1/bus-bookings`).
- **Search & Reports**: Filter bookings by **route** (source & destination), **travel date**, or **passenger name**, plus live summary stats (total tickets, fare collected, buses, routes).
- **Interactive 50-Seat Map**: Live seat availability per bus and travel date (`GET /api/v1/bus-bookings/seats`) with database-level duplicate-seat protection (`uk_bus_date_seat`).
- **Real-Time Input Validation**: Client-side JavaScript validation (`addEventListener('input', ...)`) restricts **Passenger Name** to letters (`A-Z`, `a-z`) only, immediately rejecting numbers, spaces, and special characters on both Add and Update Booking forms.
- **Persistent MySQL Storage**: Uses Hibernate (`ddl-auto=update`) with environment-variable configuration (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`).

---

## Tech Stack

- **Backend:** Java 17, Spring Boot 3.2.5, Spring Web, Spring Data JPA, Jakarta Validation
- **Database:** MySQL 8 (`mysql-connector-j`)
- **Frontend:** HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, Vanilla JavaScript
- **Deployment:** Docker (`bus-booking-system/Dockerfile`), Render, Railway MySQL

---

## Project Structure

```text
bus-booking-system/
├── database/schema.sql              # Optional MySQL schema for BusBookings
├── docs/screenshots/                # Application screenshots
├── src/main/java/com/busbooking/
│   ├── controller/                  # REST controller (/api/v1/bus-bookings)
│   ├── service/                     # Business rules & validation
│   ├── repository/                  # Spring Data JPA repository
│   ├── model/                       # BusBooking JPA entity
│   ├── dto/                         # Request/response DTOs
│   ├── exception/                   # GlobalExceptionHandler & ApiError
│   └── config/                      # CorsConfig & optional DemoDataSeeder
├── src/main/resources/
│   ├── application.properties       # MySQL & Render env var config
│   ├── application-local.properties # Local dev profile (port 8080)
│   └── static/                      # Frontend (index.html, style.css, app.js)
├── Dockerfile                       # Multi-stage Maven + Temurin 17 build
└── pom.xml
```

---

## Local Setup (Spring Tools / Maven + MySQL)

1. Ensure MySQL 8 is running locally.
2. Set environment variables (never hardcode credentials):
   - `DB_USERNAME` = your MySQL username
   - `DB_PASSWORD` = your MySQL password
   - *(Optional)* `DB_URL` = `jdbc:mysql://localhost:3306/BusBookings?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC`
3. Run with the `local` profile:
   ```bash
   cd bus-booking-system
   mvn spring-boot:run -Dspring-boot.run.profiles=local
   ```
4. Open **http://localhost:8080**.

See [bus-booking-system/README.md](bus-booking-system/README.md) for full API endpoints and Render deployment instructions.
