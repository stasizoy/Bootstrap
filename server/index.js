const path = require('path');
const express = require('express');

require('./db'); // ensures schema is initialized

const componentsRouter = require('./routes/components');
const componentMovementsRouter = require('./routes/componentMovements');
const boardsRouter = require('./routes/boards');
const projectsRouter = require('./routes/projects');
const locationsRouter = require('./routes/locations');

const app = express();
app.use(express.json());

app.use('/api/components', componentsRouter);
app.use('/api/component-movements', componentMovementsRouter);
app.use('/api/boards', boardsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/locations', locationsRouter);

app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`PCB tracker running on http://localhost:${PORT}`);
});
