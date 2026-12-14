import { Sequelize } from "sequelize";
import db from "../config/Database.js";
import Users from "./UserModel.js";

const {DataTypes} = Sequelize;

const Products = db.define('product',{
    status: {type: DataTypes.STRING, defaultValue: "pending_manager"},
    managerId: DataTypes.INTEGER,
    financeId: DataTypes.INTEGER,
    reason: DataTypes.TEXT,
    managerAt: DataTypes.DATE,
    financeAt: DataTypes.DATE,
    proof: DataTypes.BLOB,
    proofType: DataTypes.STRING,
    uuid:{
        type: DataTypes.STRING,
        defaultValue: DataTypes.UUIDV4,
        allowNull: false,
        validate:{
            notEmpty: true
        }
    },
    name:{
        type: DataTypes.STRING,
        allowNull: false,
        validate:{
            notEmpty: true,
            len: [3, 100]
        }
    },
   
    amount:{
        type: DataTypes.INTEGER,
        allowNull: false,
        validate:{ 
            notEmpty: true
        }
    },
    userId:{
        type: DataTypes.INTEGER,
        allowNull: false,
        validate:{ 
            notEmpty: true
        }
    }

},{
    freezeTableName: true
});

 Users.hasMany(Products);
 Products.belongsTo(Users, {foreignKey: 'userId'});
 Products.belongsTo(Users, {as: 'manager', foreignKey: 'managerId'});
 Products.belongsTo(Users, {as: 'finance', foreignKey: 'financeId'});

export default Products;
