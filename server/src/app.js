import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import farmerRoutes from './routes/farmer.routes.js';
import buyerRoutes from './routes/buyer.routes.js';
import productRoutes from './routes/product.routes.js';
import demandRoutes from './routes/demandOrder.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import logisticsRoutes from './routes/logistics.routes.js';
import purchaseOrderRoutes from './routes/purchaseOrder.routes.js';
import recommendationRoutes from './routes/recommendation.routes.js';
import assistantRoutes from './routes/assistant.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import intelligenceRoutes from './routes/intelligence.routes.js';
import { startNotificationWorker } from './services/notification.service.js';
import { notFound,errorHandler } from './middleware/errorHandler.js';

const app=express();
app.use(helmet());
app.use(cors({origin:env.corsOrigin}));
app.use(express.json({limit:'1mb'}));
app.use(rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:true,legacyHeaders:false}));
app.get('/health',(req,res)=>res.json({status:'ok',service:'fasalsync-api'}));
app.use('/api/auth',authRoutes);
app.use('/api/farmers',farmerRoutes);
app.use('/api/buyers',buyerRoutes);
app.use('/api/products',productRoutes);
app.use('/api/demands',demandRoutes);
app.use('/api/transactions',transactionRoutes);
app.use('/api/logistics',logisticsRoutes);
app.use('/api/orders',purchaseOrderRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/intelligence', intelligenceRoutes);
app.use(notFound); app.use(errorHandler);

export default app;

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.port, () => console.log(`FasalSync API listening on ${env.port}`));
  startNotificationWorker();
}
