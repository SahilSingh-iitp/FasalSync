import dotenv from 'dotenv';
import { validateProductionJwtSecret } from './jwtSecret.js';
dotenv.config();
export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'local-only-insecure-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8001',
  imdApiBaseUrl: process.env.IMD_API_BASE_URL || 'https://api.imd.gov.in/api/v1',
  imdApiToken: process.env.IMD_API_TOKEN || '',
  openMeteoBaseUrl: process.env.OPEN_METEO_BASE_URL || 'https://api.open-meteo.com/v1',
  openMeteoGeocodingUrl: process.env.OPEN_METEO_GEOCODING_URL || 'https://geocoding-api.open-meteo.com/v1/search',
  mandiApiBaseUrl: process.env.MANDI_API_BASE_URL || 'https://api.data.gov.in/resource',
  mandiApiKey: process.env.MANDI_API_KEY || '',
  mandiResourceId: process.env.MANDI_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPassword: process.env.SMTP_PASSWORD || '',
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || '',
};
if (env.nodeEnv === 'production') {
  validateProductionJwtSecret(env.jwtSecret);
}
