-- mentor.com — database schema (matches Chapter 7 of the synopsis)
-- Run once in MySQL:  mysql -u root -p < schema.sql
-- Then load demo data: mysql -u root -p < seed.sql
-- WARNING: re-running this drops and recreates every table in `mentor_com`.

CREATE DATABASE IF NOT EXISTS mentor_com
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mentor_com;
SET NAMES utf8mb4;

-- Drop children before parents so foreign keys don't block the reset
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS answers;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS resources;
DROP TABLE IF EXISTS project_progress;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS mentors;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS users;

-- Table 7.1
CREATE TABLE users (
  user_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'mentor', 'admin') NOT NULL,
  college_name VARCHAR(150) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- Table 7.2
CREATE TABLE students (
  student_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  course VARCHAR(50) NULL,
  semester VARCHAR(20) NULL,
  roll_no VARCHAR(50) NULL,
  UNIQUE KEY uq_students_user (user_id),
  UNIQUE KEY uq_students_roll_no (roll_no),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id)
    REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table 7.3
CREATE TABLE mentors (
  mentor_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  expertise VARCHAR(150) NULL,
  designation VARCHAR(100) NULL,
  UNIQUE KEY uq_mentors_user (user_id),
  CONSTRAINT fk_mentors_user FOREIGN KEY (user_id)
    REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table 7.4
CREATE TABLE projects (
  project_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  mentor_id INT NULL,
  title VARCHAR(200) NOT NULL,
  domain VARCHAR(100) NULL,
  description TEXT NULL,
  status VARCHAR(50) DEFAULT 'Topic Selection',
  progress_percent INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_projects_progress CHECK (progress_percent BETWEEN 0 AND 100),
  CONSTRAINT fk_projects_student FOREIGN KEY (student_id)
    REFERENCES students (student_id) ON DELETE CASCADE,
  CONSTRAINT fk_projects_mentor FOREIGN KEY (mentor_id)
    REFERENCES mentors (mentor_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Table 7.5
CREATE TABLE project_progress (
  progress_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  stage ENUM('Topic', 'Synopsis', 'Development', 'Report', 'Viva') NOT NULL,
  status ENUM('Pending', 'In Progress', 'Submitted', 'Approved', 'Revision') NOT NULL,
  remarks TEXT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_progress_project FOREIGN KEY (project_id)
    REFERENCES projects (project_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table 7.6
CREATE TABLE resources (
  resource_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  resource_type ENUM('article', 'video', 'document', 'project') NOT NULL,
  stage VARCHAR(50) NULL,
  url VARCHAR(255) NULL,
  uploaded_by INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_resources_user FOREIGN KEY (uploaded_by)
    REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Table 7.7
CREATE TABLE questions (
  question_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_questions_student FOREIGN KEY (student_id)
    REFERENCES students (student_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table 7.8
CREATE TABLE answers (
  answer_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  user_id INT NOT NULL,
  answer_text TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_answers_question FOREIGN KEY (question_id)
    REFERENCES questions (question_id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_user FOREIGN KEY (user_id)
    REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table 7.9
CREATE TABLE notifications (
  notification_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  message VARCHAR(255) NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
    REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;
