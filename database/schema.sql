CREATE DATABASE IF NOT EXISTS cyber_vault;
USE cyber_vault;

CREATE TABLE IF NOT EXISTS game_results (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(20) NOT NULL,
  score INT UNSIGNED NOT NULL DEFAULT 0,
  completion_time INT UNSIGNED NOT NULL,
  level_reached TINYINT UNSIGNED NOT NULL,
  accuracy DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_score_time (score DESC, completion_time ASC),
  INDEX idx_username (username)
);
