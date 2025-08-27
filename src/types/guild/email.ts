export interface GuildEmailEnhancements {
  matterLinkage: {
    autoDetectMatterReference: boolean;
    suggestMatterAssociation: boolean;
    validateClientConfidentiality: boolean;
  };
  collaborationContext: {
    identifyGuildMembers: boolean;
    flagCrossPracticeEmails: boolean;
    trackCollaborationMetrics: boolean;
  };
  professionalStandards: {
    privilegeScanning: boolean;
    conflictDetection: boolean;
    complianceTracking: boolean;
  };
}

export const defaultGuildEnhancements: GuildEmailEnhancements = {
  matterLinkage: {
    autoDetectMatterReference: true,
    suggestMatterAssociation: true,
    validateClientConfidentiality: true,
  },
  collaborationContext: {
    identifyGuildMembers: true,
    flagCrossPracticeEmails: true,
    trackCollaborationMetrics: true,
  },
  professionalStandards: {
    privilegeScanning: true,
    conflictDetection: true,
    complianceTracking: true,
  },
};
