-- Create isolated test database alongside the default development database
SELECT 'CREATE DATABASE concert_booking_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'concert_booking_test')\gexec
