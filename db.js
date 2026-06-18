const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'student_registration',
};

let pool;

async function initDb() {
  const bootstrap = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
  });

  await bootstrap.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await bootstrap.end();

  pool = mysql.createPool({
    ...dbConfig,
    waitForConnections: true,
    connectionLimit: 10,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(64) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await seedDefaultAdmin();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      date_of_birth VARCHAR(32) NOT NULL,
      gender VARCHAR(64) NOT NULL,
      civil_status VARCHAR(64) NOT NULL,
      residential_address TEXT NOT NULL,
      phone VARCHAR(64) NOT NULL,
      email VARCHAR(255) NOT NULL,
      citizenship_status VARCHAR(128) NOT NULL,
      academic_status VARCHAR(128) NOT NULL,
      gpa DOUBLE NOT NULL,
      extracurricular TEXT,
      academic_goals_essay TEXT NOT NULL,
      critical_thinking VARCHAR(64) NOT NULL,
      written_communication VARCHAR(64) NOT NULL,
      mathematical_reasoning VARCHAR(64) NOT NULL,
      time_management VARCHAR(64) NOT NULL,
      research_skills VARCHAR(64) NOT NULL,
      cet_result_path VARCHAR(512) NOT NULL,
      shs_certificate_path VARCHAR(512) NOT NULL,
      shs_report_card_path VARCHAR(512) NOT NULL,
      form_clarity_rating INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function saveSubmission(data) {
  const [result] = await pool.execute(
    `INSERT INTO submissions (
      full_name, date_of_birth, gender, civil_status, residential_address,
      phone, email, citizenship_status, academic_status, gpa, extracurricular,
      academic_goals_essay, critical_thinking, written_communication,
      mathematical_reasoning, time_management, research_skills,
      cet_result_path, shs_certificate_path, shs_report_card_path, form_clarity_rating
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.full_name,
      data.date_of_birth,
      data.gender,
      data.civil_status,
      data.residential_address,
      data.phone,
      data.email,
      data.citizenship_status,
      data.academic_status,
      data.gpa,
      data.extracurricular,
      data.academic_goals_essay,
      data.critical_thinking,
      data.written_communication,
      data.mathematical_reasoning,
      data.time_management,
      data.research_skills,
      data.cet_result_path,
      data.shs_certificate_path,
      data.shs_report_card_path,
      data.form_clarity_rating,
    ]
  );
  return result.insertId;
}

async function getAll() {
  const [rows] = await pool.query(
    'SELECT * FROM submissions ORDER BY created_at DESC'
  );
  return rows;
}

async function getById(id) {
  const [rows] = await pool.execute(
    'SELECT * FROM submissions WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

async function seedDefaultAdmin() {
  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM admins');
  if (rows[0].count > 0) return;

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'changeme';
  const passwordHash = await bcrypt.hash(password, 12);
  await pool.execute(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
    [username, passwordHash]
  );
}

async function getAdminByUsername(username) {
  const [rows] = await pool.execute(
    'SELECT * FROM admins WHERE username = ?',
    [username]
  );
  return rows[0] || null;
}

async function getAdminById(id) {
  const [rows] = await pool.execute(
    'SELECT id, username, created_at, updated_at FROM admins WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

async function getAllAdmins() {
  const [rows] = await pool.query(
    'SELECT id, username, created_at, updated_at FROM admins ORDER BY username ASC'
  );
  return rows;
}

async function countAdmins() {
  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM admins');
  return rows[0].count;
}

async function createAdmin(username, passwordHash) {
  const [result] = await pool.execute(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
    [username, passwordHash]
  );
  return result.insertId;
}

async function updateAdmin(id, { username, passwordHash }) {
  const fields = [];
  const values = [];

  if (username !== undefined) {
    fields.push('username = ?');
    values.push(username);
  }
  if (passwordHash !== undefined) {
    fields.push('password_hash = ?');
    values.push(passwordHash);
  }

  if (!fields.length) return false;

  values.push(id);
  const [result] = await pool.execute(
    `UPDATE admins SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
  return result.affectedRows > 0;
}

async function deleteAdmin(id) {
  const [result] = await pool.execute('DELETE FROM admins WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  initDb,
  saveSubmission,
  getAll,
  getById,
  getAdminByUsername,
  getAdminById,
  getAllAdmins,
  countAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
};
