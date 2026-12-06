-- Optional: Hibernate creates this automatically (ddl-auto=update).
-- Run manually only if you prefer to create the schema yourself.
CREATE DATABASE IF NOT EXISTS BusBookings;
USE BusBookings;

CREATE TABLE IF NOT EXISTS BusBookings (
    BookingID     INT           NOT NULL AUTO_INCREMENT,
    PassengerName VARCHAR(100)  NOT NULL,
    BusNumber     VARCHAR(20)   NOT NULL,
    Source        VARCHAR(50)   NOT NULL,
    Destination   VARCHAR(50)   NOT NULL,
    TravelDate    DATE          NOT NULL,
    SeatNumber    INT           NOT NULL,
    TicketFare    DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (BookingID),
    CONSTRAINT uk_bus_date_seat UNIQUE (BusNumber, TravelDate, SeatNumber)
);
