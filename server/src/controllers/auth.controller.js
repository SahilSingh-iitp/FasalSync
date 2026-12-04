import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User.js';
import { env } from '../config/env.js';

const registerSchema = z.object({
  fullName:z.string().min(2).max(160), email:z.string().email(),
  password:z.string().min(8), role:z.enum(['farmer','buyer']),
  phone:z.string().optional(), location:z.string().optional(), businessName:z.string().optional()
});
export async function register(req,res,next) {
  try {
    const d = registerSchema.parse(req.body);
    if (await User.findByEmail(d.email)) return res.status(409).json({error:'Email already registered'});
    const passwordHash = await bcrypt.hash(d.password, 12);
    const user = await User.create({...d,passwordHash});
    const token = jwt.sign({sub:user.id,role:user.role},env.jwtSecret,{expiresIn:env.jwtExpiresIn});
    res.status(201).json({user,token});
  } catch(e) { next(e); }
}
export async function login(req,res,next) {
  try {
    const d = z.object({email:z.string().email(),password:z.string().min(1)}).parse(req.body);
    const user = await User.findByEmail(d.email);
    if (!user || !(await bcrypt.compare(d.password,user.password_hash))) return res.status(401).json({error:'Invalid email or password'});
    const token = jwt.sign({sub:user.id,role:user.role},env.jwtSecret,{expiresIn:env.jwtExpiresIn});
    res.json({user:{id:user.id,full_name:user.full_name,email:user.email,role:user.role,location:user.location,business_name:user.business_name},token});
  } catch(e) { next(e); }
}
