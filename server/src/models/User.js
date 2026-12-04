import { query } from '../config/db.js';
export const User = {
  async findByEmail(email) {
    const { rows } = await query('SELECT * FROM users WHERE LOWER(email)=LOWER($1)', [email]);
    return rows[0] || null;
  },
  async create({ fullName, email, phone, passwordHash, role, location, businessName }) {
    const { rows } = await query(
      `INSERT INTO users(full_name,email,phone,password_hash,role,location,business_name)
       VALUES($1,$2,$3,$4,$5,$6,$7)
       RETURNING id,full_name,email,role,location,business_name`,
      [fullName,email,phone || null,passwordHash,role,location || null,businessName || null]
    );
    return rows[0];
  }
};
