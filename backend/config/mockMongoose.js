const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, '../mock_db.json');

// Helper to read database
function readDB() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading mock DB:', err);
  }
  return { User: [], Booking: [], Listing: [] };
}

// Helper to write database
function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing mock DB:', err);
  }
}

// Initialize mock DB with some default Stays and Activities if empty
const db = readDB();
if (!db.Listing || db.Listing.length === 0) {
  db.Listing = [
    {
      _id: "l1",
      title: "Aloha on the Ganges",
      description: "A luxury resort overlooking the holy river Ganges, featuring top-notch wellness spa and yoga retreats.",
      location: "Rishikesh, Uttarakhand",
      city: "Rishikesh",
      state: "Uttarakhand",
      price: 8500,
      category: "Stay",
      subCategory: "hotel",
      contact: "+919999999999",
      ownerName: "Manager Aloha",
      facilities: ["Pool", "Spa", "Yoga", "River View"],
      maxGuests: 2,
      bedrooms: 1,
      bathrooms: 1,
      images: ["https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=600"],
      createdAt: new Date().toISOString()
    },
    {
      _id: "l2",
      title: "White Water Rafting — Grade 4",
      description: "Navigate the thrilling rapids of the Ganges with expert guides. Experience the ultimate adrenaline rush amidst the breathtaking Himalayan foothills.",
      location: "Rishikesh, Uttarakhand",
      city: "Rishikesh",
      state: "Uttarakhand",
      price: 1200,
      category: "Activities",
      subCategory: "Extreme",
      contact: "+919999999999",
      ownerName: "Rafting Rishikesh",
      facilities: ["Safety Gear", "Expert Guide", "First Aid"],
      maxGuests: 20,
      images: ["https://images.unsplash.com/photo-1530866495561-507c9faab2ed?w=800"],
      createdAt: new Date().toISOString()
    },
    {
      _id: "l3",
      title: "Royal Enfield Classic 350",
      description: "Rent a classic Cruiser bike to explore the beautiful valleys of Uttarakhand.",
      location: "Rishikesh, Uttarakhand",
      city: "Rishikesh",
      state: "Uttarakhand",
      price: 199,
      category: "Transport",
      subCategory: "bikes",
      contact: "+919999999999",
      ownerName: "Himalayan Rentals",
      facilities: ["Helmet", "2 Seats", "Cruiser"],
      maxGuests: 2,
      images: ["https://images.unsplash.com/photo-1558981403-c5f91cbba527?w=600"],
      createdAt: new Date().toISOString()
    }
  ];
  writeDB(db);
}

// Mock Query class to support chainable .sort() and .then()
class MockQuery {
  constructor(results) {
    this.results = results;
  }
  sort(sortObj) {
    if (sortObj && sortObj.createdAt === -1) {
      this.results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return this;
  }
  then(resolve, reject) {
    return Promise.resolve(this.results).then(resolve, reject);
  }
  catch(reject) {
    return Promise.resolve(this.results).catch(reject);
  }
}

// Mock Model Document
class MockDocument {
  constructor(modelName, data) {
    Object.assign(this, data);
    this._id = this._id || 'mock_' + Math.random().toString(36).substr(2, 9);
    this.createdAt = this.createdAt || new Date().toISOString();
    Object.defineProperty(this, '_modelName', { value: modelName, enumerable: false });
  }
  async save() {
    const db = readDB();
    db[this._modelName] = db[this._modelName] || [];
    
    // Check if it already exists, if so update it
    const index = db[this._modelName].findIndex(doc => doc._id === this._id);
    const plainData = JSON.parse(JSON.stringify(this));
    if (index >= 0) {
      db[this._modelName][index] = plainData;
    } else {
      db[this._modelName].push(plainData);
    }
    writeDB(db);
    return this;
  }
}

// Factory to create Model
function createModel(modelName) {
  class Model extends MockDocument {
    constructor(data) {
      super(modelName, data);
    }

    static find(query = {}) {
      const db = readDB();
      const collection = db[modelName] || [];
      
      const filtered = collection.filter(doc => {
        for (const key in query) {
          const val = query[key];
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            // Handle logical query operator ($lte, $gte, etc.)
            for (const op in val) {
              if (op === '$lte') {
                if (!(new Date(doc[key]) <= new Date(val[op]))) return false;
              } else if (op === '$gte') {
                if (!(new Date(doc[key]) >= new Date(val[op]))) return false;
              }
            }
          } else {
            // Handle regular match
            if (doc[key] !== val) return false;
          }
        }
        return true;
      });

      // Map back to document instances
      const docs = filtered.map(item => new Model(item));
      return new MockQuery(docs);
    }

    static async findOne(query = {}) {
      const db = readDB();
      const collection = db[modelName] || [];
      const item = collection.find(doc => {
        for (const key in query) {
          if (doc[key] !== query[key]) return false;
        }
        return true;
      });
      return item ? new Model(item) : null;
    }

    static async findOneAndUpdate(query = {}, update = {}, options = {}) {
      const db = readDB();
      db[modelName] = db[modelName] || [];
      
      let item = db[modelName].find(doc => {
        for (const key in query) {
          if (doc[key] !== query[key]) return false;
        }
        return true;
      });

      if (!item) {
        if (options.upsert) {
          // Create new
          const newDoc = {
            _id: 'mock_' + Math.random().toString(36).substr(2, 9),
            createdAt: new Date().toISOString(),
            ...query
          };
          // Apply update operators if any ($set, etc. or direct fields)
          const fieldsToSet = update.$set || update;
          Object.assign(newDoc, fieldsToSet);
          db[modelName].push(newDoc);
          writeDB(db);
          return new Model(newDoc);
        }
        return null;
      }

      // Apply update
      const fieldsToSet = update.$set || update;
      Object.assign(item, fieldsToSet);
      writeDB(db);
      return new Model(item);
    }
  }

  return Model;
}

const mockMongoose = {
  connect: async (uri) => {
    console.log(`🔌 [MOCK DB] Simulated connection successful to ${uri}`);
    return {
      connection: {
        host: 'localhost (in-memory mock)',
        name: 'mock-database'
      }
    };
  },
  Schema: function(definition, options) {
    this.definition = definition;
    this.options = options;
  },
  model: function(name, schema) {
    return createModel(name);
  }
};

mockMongoose.Schema.prototype.index = function() {};
mockMongoose.Schema.prototype.plugin = function() {};

module.exports = mockMongoose;
