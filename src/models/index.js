const sequelize = require("../config/database");
const Role = require("./role");
const Permission = require("./permission");
const RolePermission = require("./rolePermission");
const User = require("./user");
const UserSession = require("./userSession");
const Industry = require("./industry");
const BusinessCategory = require("./businessCategory");
const NigerianState = require("./nigerianState");
const LocalGovernmentArea = require("./localGovernmentArea");
const BusinessSource = require("./businessSource");
const Business = require("./business");
const BusinessContact = require("./businessContact");
const BusinessSocialLink = require("./businessSocialLink");
const BusinessFieldProvenance = require("./businessFieldProvenance");
const CollectionJob = require("./collectionJob");
const CollectionJobLog = require("./collectionJobLog");
const CollectionTask = require("./collectionTask");
const CollectionJobBusiness = require("./collectionJobBusiness");
const BusinessVerification = require("./businessVerification");
const DuplicateCandidate = require("./duplicateCandidate");
const ExportJob = require("./exportJob");
const AuditLog = require("./auditLog");
const CorrectionRequest = require("./correctionRequest");
const ScheduleConfig = require("./scheduleConfig");

Role.hasMany(User, { foreignKey: "roleId" });
User.belongsTo(Role, { foreignKey: "roleId" });
Role.belongsToMany(Permission, { through: RolePermission, foreignKey: "roleId" });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: "permissionId" });
User.hasMany(UserSession, { foreignKey: "userId" });
UserSession.belongsTo(User, { foreignKey: "userId" });

Industry.hasMany(BusinessCategory, { foreignKey: "industryId" });
BusinessCategory.belongsTo(Industry, { foreignKey: "industryId" });

NigerianState.hasMany(LocalGovernmentArea, { foreignKey: "stateId" });
LocalGovernmentArea.belongsTo(NigerianState, { foreignKey: "stateId" });

Business.belongsTo(Industry, { foreignKey: "industryId" });
Business.belongsTo(BusinessCategory, { foreignKey: "categoryId" });
Business.belongsTo(NigerianState, { foreignKey: "stateId" });
Business.belongsTo(LocalGovernmentArea, { foreignKey: "lgaId" });
Business.belongsTo(BusinessSource, { foreignKey: "sourceId" });
Business.hasMany(BusinessContact, { foreignKey: "businessId" });
Business.hasMany(BusinessSocialLink, { foreignKey: "businessId" });
Business.hasMany(BusinessFieldProvenance, { foreignKey: "businessId" });
Business.hasMany(BusinessVerification, { foreignKey: "businessId" });
BusinessContact.belongsTo(Business, { foreignKey: "businessId" });
BusinessSocialLink.belongsTo(Business, { foreignKey: "businessId" });
BusinessFieldProvenance.belongsTo(Business, { foreignKey: "businessId" });
BusinessVerification.belongsTo(Business, { foreignKey: "businessId" });
BusinessVerification.belongsTo(User, { foreignKey: "reviewedBy" });

CollectionJob.hasMany(CollectionJobLog, { foreignKey: "jobId" });
CollectionJob.hasMany(CollectionTask, { foreignKey: "jobId" });
CollectionJob.belongsTo(BusinessSource, { foreignKey: "sourceId" });
CollectionJobLog.belongsTo(CollectionJob, { foreignKey: "jobId" });
CollectionTask.belongsTo(CollectionJob, { foreignKey: "jobId" });
CollectionJob.hasMany(CollectionJobBusiness, { foreignKey: "jobId" });
CollectionJobBusiness.belongsTo(CollectionJob, { foreignKey: "jobId" });
CollectionJobBusiness.belongsTo(Business, { foreignKey: "businessId" });

DuplicateCandidate.belongsTo(Business, { foreignKey: "businessId", as: "business" });
DuplicateCandidate.belongsTo(Business, { foreignKey: "matchBusinessId", as: "match" });

ExportJob.belongsTo(User, { foreignKey: "createdBy" });
AuditLog.belongsTo(User, { foreignKey: "userId" });
CorrectionRequest.belongsTo(Business, { foreignKey: "businessId" });

module.exports = {
  sequelize,
  Role,
  Permission,
  RolePermission,
  User,
  UserSession,
  Industry,
  BusinessCategory,
  NigerianState,
  LocalGovernmentArea,
  BusinessSource,
  Business,
  BusinessContact,
  BusinessSocialLink,
  BusinessFieldProvenance,
  CollectionJob,
  CollectionJobLog,
  CollectionTask,
  CollectionJobBusiness,
  BusinessVerification,
  DuplicateCandidate,
  ExportJob,
  AuditLog,
  CorrectionRequest,
  ScheduleConfig,
};
