import express from 'express';
import cors from 'cors';
import { initDatabase } from './config/database.js';
import authRoutes from './routes/auth.js';
import { requireAdmin, requireAdminTotal } from './middleware/auth.js';
import personnelRoutes from './routes/personnel.js';
import designationsRoutes from './routes/designations.js';
import planningRoutes from './routes/planning.js';
import databaseRoutes from './routes/database.js';
import departementsRoutes from './routes/departements.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

initDatabase();

// Route publique de connexion
app.use('/api/auth', authRoutes);

// Routes protégées en écriture (lecture ouverte aux comptes connectés, écriture réservée ADMIN)
app.use('/api/personnel', requireAdmin, personnelRoutes);
app.use('/api/designations', requireAdmin, designationsRoutes);
app.use('/api/departements', requireAdmin, departementsRoutes);
app.use('/api/planning', requireAdmin, planningRoutes);
app.use('/api/database', requireAdminTotal, databaseRoutes);

app.listen(PORT, () => {
  console.log(`API SDE démarrée sur http://localhost:${PORT}`);
});