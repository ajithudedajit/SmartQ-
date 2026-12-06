export const defaultInstitutionSettings = {
  institutionName: 'Jain College of Engineering & Research',
  institutionLocation: 'Udyambag, Belagavi.',
};

function settingsKey(userId) {
  return 'smartq_institution_' + userId;
}

export function readInstitutionSettings(userId) {
  if (!userId) return defaultInstitutionSettings;
  try {
    return { ...defaultInstitutionSettings, ...JSON.parse(localStorage.getItem(settingsKey(userId))) };
  } catch {
    return defaultInstitutionSettings;
  }
}

export function saveInstitutionSettings(userId, settings) {
  localStorage.setItem(settingsKey(userId), JSON.stringify(settings));
}
