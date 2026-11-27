const {
  approveUserAccount,
  updateUserAccount,
  syncPublicProfile,
} = require('./src/auth/userManagement');

const {
  approvePhotoSubmission,
  rejectPhotoSubmission,
  deletePhoto,
} = require('./src/moderation/photoModeration');

const {
  checkDuplicatePhoto,
  resubmitRejectedPhoto,
} = require('./src/photos/photoOperations');

const {
  updatePublishedPhoto,
  manageAlbum,
  updateSiteSettings,
  resolveCorrectionRequest,
} = require('./src/admin/adminOperations');

exports.approveUserAccount = approveUserAccount;
exports.updateUserAccount = updateUserAccount;
exports.syncPublicProfile = syncPublicProfile;

exports.approvePhotoSubmission = approvePhotoSubmission;
exports.rejectPhotoSubmission = rejectPhotoSubmission;
exports.deletePhoto = deletePhoto;

exports.checkDuplicatePhoto = checkDuplicatePhoto;
exports.resubmitRejectedPhoto = resubmitRejectedPhoto;

exports.updatePublishedPhoto = updatePublishedPhoto;
exports.manageAlbum = manageAlbum;
exports.updateSiteSettings = updateSiteSettings;
exports.resolveCorrectionRequest = resolveCorrectionRequest;
