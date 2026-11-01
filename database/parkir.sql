-- Database aplikasi parkir, sesuai SPK UKK RPL Paket 2.
-- Akun awal: admin, petugas, owner. Password semua akun: 123456.

CREATE DATABASE IF NOT EXISTS parkir;
USE parkir;

CREATE TABLE tb_user (
    id_user INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nama_lengkap VARCHAR(50) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    role ENUM('admin', 'petugas', 'owner') NOT NULL,
    status_aktif TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE tb_tarif (
    id_tarif INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    jenis_kendaraan ENUM('motor', 'mobil', 'lainnya') NOT NULL UNIQUE,
    tarif_per_jam DECIMAL(10, 0) NOT NULL
);

CREATE TABLE tb_area_parkir (
    id_area INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nama_area VARCHAR(50) NOT NULL UNIQUE,
    kapasitas INT(5) NOT NULL,
    terisi INT(5) NOT NULL DEFAULT 0
);

CREATE TABLE tb_kendaraan (
    id_kendaraan INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    plat_nomor VARCHAR(15) NOT NULL UNIQUE,
    jenis_kendaraan VARCHAR(20) NOT NULL,
    warna VARCHAR(20) NOT NULL DEFAULT '-',
    pemilik VARCHAR(100) NOT NULL DEFAULT '-',
    id_user INT(11) NULL,
    FOREIGN KEY (id_user) REFERENCES tb_user (id_user) ON DELETE SET NULL
);

CREATE TABLE tb_transaksi (
    id_parkir INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    id_kendaraan INT(11) NOT NULL,
    waktu_masuk DATETIME NOT NULL,
    waktu_keluar DATETIME NULL,
    id_tarif INT(11) NOT NULL,
    durasi_jam INT(5) NULL,
    biaya_total DECIMAL(10, 0) NULL,
    status ENUM('masuk', 'keluar') NOT NULL DEFAULT 'masuk',
    id_user INT(11) NULL,
    id_area INT(11) NOT NULL,
    INDEX idx_status (status),
    INDEX idx_waktu_keluar (waktu_keluar),
    FOREIGN KEY (id_kendaraan) REFERENCES tb_kendaraan (id_kendaraan),
    FOREIGN KEY (id_tarif) REFERENCES tb_tarif (id_tarif),
    FOREIGN KEY (id_user) REFERENCES tb_user (id_user) ON DELETE SET NULL,
    FOREIGN KEY (id_area) REFERENCES tb_area_parkir (id_area)
);

CREATE TABLE tb_log_aktivitas (
    id_log INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    id_user INT(11) NULL,
    aktivitas VARCHAR(100) NOT NULL,
    waktu_aktivitas DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_user) REFERENCES tb_user (id_user) ON DELETE SET NULL
);

INSERT INTO tb_user (nama_lengkap, username, password, role) VALUES
    ('Admin Parkir', 'admin', '$2b$10$1/r3hJKsFTO09R9.B6FJdupXobBzGWriY7nA78Z0K.g7sXsKs1UbO', 'admin'),
    ('Petugas Gerbang', 'petugas', '$2b$10$1/r3hJKsFTO09R9.B6FJdupXobBzGWriY7nA78Z0K.g7sXsKs1UbO', 'petugas'),
    ('Pemilik Parkir', 'owner', '$2b$10$1/r3hJKsFTO09R9.B6FJdupXobBzGWriY7nA78Z0K.g7sXsKs1UbO', 'owner');

INSERT INTO tb_tarif (jenis_kendaraan, tarif_per_jam) VALUES
    ('motor', 2000),
    ('mobil', 5000),
    ('lainnya', 10000);

INSERT INTO tb_area_parkir (nama_area, kapasitas) VALUES
    ('Area A', 50),
    ('Area B', 30),
    ('Area C', 2);
