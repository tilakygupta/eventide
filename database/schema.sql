CREATE DATABASE IF NOT EXISTS event_ticket_booking
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE event_ticket_booking;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_code VARCHAR(150) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  venue VARCHAR(150) NOT NULL,
  category VARCHAR(150) NOT NULL,
  date_time DATETIME(3) NOT NULL,
  ticket_price DECIMAL(10, 2) NOT NULL,
  seats_available INT UNSIGNED NOT NULL,
  deleted_at DATETIME NULL,
  CHECK (ticket_price >= 0),
  INDEX (date_time)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  event_id INT NOT NULL,
  tickets INT UNSIGNED NOT NULL,
  total_price DECIMAL(16, 2) NOT NULL,
  booked_at DATETIME(3) NOT NULL,
  status ENUM('confirmed', 'cancelled') NOT NULL DEFAULT 'confirmed',
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (event_id) REFERENCES events(id),
  CHECK (tickets > 0),
  INDEX (user_id)
) ENGINE=InnoDB;