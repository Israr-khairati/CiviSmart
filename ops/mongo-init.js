// Runs once, when the database is first created: the account the backend uses.
// It may add and read audit entries, but not change or remove them.
const app = db.getSiblingDB('civismart');
const all = ['find', 'insert', 'update', 'remove', 'createCollection', 'createIndex', 'dropIndex', 'listIndexes', 'collMod'];
const collection = (name, actions) => ({ resource: { db: 'civismart', collection: name }, actions });

app.createRole({
  role: 'civismartBackend',
  privileges: [
    { resource: { db: 'civismart', collection: '' }, actions: ['listCollections'] },
    collection('auditlogs', ['find', 'insert', 'createCollection', 'createIndex', 'listIndexes']),
    ...['users', 'complaints', 'counters', 'otpverifications', 'quotas', 'revokedsessions', 'migrations'].map((name) =>
      collection(name, all)
    ),
  ],
  roles: [],
});
app.createUser({ user: 'civismart', pwd: process.env.MONGO_APP_PASSWORD, roles: ['civismartBackend'] });
