const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "", // Left blank for default local Homebrew installations
  database: "VoyaGoDB",
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;
