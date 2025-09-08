import { 
  Job, 
  User, 
  JobFilters, 
  JobSearchCriteria,
  UserFilters,
  PublicUserProfile 
} from "@/types/domains";

/**
 * Business logic for matching jobs with suitable lawyers
 */
export class JobMatchingEngine {

  /**
   * Calculate compatibility score between a job and a lawyer
   */
  static calculateCompatibilityScore(job: Job, lawyer: User): number {
    let score = 0;
    let maxScore = 0;

    // Practice area match (30 points)
    maxScore += 30;
    if (lawyer.practice_areas?.includes(job.practice_area_required)) {
      score += 30;
    } else if (lawyer.practice_areas?.some(area => 
      this.areRelatedPracticeAreas(area, job.practice_area_required)
    )) {
      score += 15;
    }

    // Specialization tags match (25 points)
    maxScore += 25;
    if (lawyer.specialization_tags && job.required_skills) {
      const matchingTags = lawyer.specialization_tags.filter(tag =>
        job.required_skills!.some(skill => 
          tag.toLowerCase().includes(skill.toLowerCase()) ||
          skill.toLowerCase().includes(tag.toLowerCase())
        )
      );
      score += Math.min(25, (matchingTags.length / job.required_skills.length) * 25);
    }

    // Experience level vs complexity (20 points)
    maxScore += 20;
    const experienceScore = this.calculateExperienceMatch(lawyer, job.matter_complexity);
    score += experienceScore;

    // Location compatibility (15 points)
    maxScore += 15;
    if (!job.location_requirements || job.location_requirements === 'remote') {
      score += 15; // Remote work friendly
    } else if (lawyer.address && job.location_requirements) {
      const locationScore = this.calculateLocationMatch(lawyer.address, job.location_requirements);
      score += locationScore;
    }

    // Rating and reviews (10 points)
    maxScore += 10;
    if (lawyer.rating_score && lawyer.review_count) {
      const ratingScore = Math.min(10, (lawyer.rating_score / 5) * 10);
      const reviewBonus = Math.min(2, lawyer.review_count / 5);
      score += ratingScore + reviewBonus;
    }

    return Math.round((score / maxScore) * 100);
  }

  /**
   * Find top matching lawyers for a job
   */
  static findMatchingLawyers(
    job: Job,
    availableLawyers: User[],
    filters?: UserFilters
  ): Array<{ lawyer: User; score: number; reasons: string[] }> {
    
    const filteredLawyers = availableLawyers.filter(lawyer => {
      // Basic filters
      if (lawyer.member_status !== 'active') return false;
      if (lawyer.collaboration_interest === 'instructing') return false;
      
      // Apply additional filters
      if (filters?.practice_areas?.length && 
          !lawyer.practice_areas?.some(area => filters.practice_areas!.includes(area))) {
        return false;
      }
      
      if (filters?.rating_min && 
          (!lawyer.rating_score || lawyer.rating_score < filters.rating_min)) {
        return false;
      }
      
      return true;
    });

    const matches = filteredLawyers.map(lawyer => {
      const score = this.calculateCompatibilityScore(job, lawyer);
      const reasons = this.generateMatchReasons(job, lawyer, score);
      
      return { lawyer, score, reasons };
    });

    return matches
      .filter(match => match.score >= 40) // Minimum threshold
      .sort((a, b) => b.score - a.score)
      .slice(0, 10); // Top 10 matches
  }

  /**
   * Generate human-readable reasons for the match
   */
  private static generateMatchReasons(job: Job, lawyer: User, score: number): string[] {
    const reasons: string[] = [];

    if (lawyer.practice_areas?.includes(job.practice_area_required)) {
      reasons.push(`Expert in ${job.practice_area_required}`);
    }

    if (lawyer.specialization_tags && job.required_skills) {
      const matchingTags = lawyer.specialization_tags.filter(tag =>
        job.required_skills!.some(skill => 
          tag.toLowerCase().includes(skill.toLowerCase())
        )
      );
      if (matchingTags.length > 0) {
        reasons.push(`Specializes in ${matchingTags.slice(0, 2).join(', ')}`);
      }
    }

    if (lawyer.rating_score && lawyer.rating_score >= 4.0) {
      reasons.push(`Highly rated (${lawyer.rating_score}/5)`);
    }

    if (lawyer.review_count && lawyer.review_count >= 10) {
      reasons.push(`Experienced with ${lawyer.review_count} reviews`);
    }

    const complexityMatch = this.getComplexityExperience(lawyer);
    if (complexityMatch.includes(job.matter_complexity)) {
      reasons.push(`Suitable for ${job.matter_complexity} matters`);
    }

    return reasons;
  }

  /**
   * Check if practice areas are related
   */
  private static areRelatedPracticeAreas(area1: string, area2: string): boolean {
    const relatedAreas: Record<string, string[]> = {
      'Corporate Law': ['Commercial Law', 'Business Law', 'Contract Law'],
      'Employment Law': ['Industrial Relations', 'Workplace Law'],
      'Property Law': ['Real Estate', 'Conveyancing', 'Construction Law'],
      'Family Law': ['Divorce Law', 'Child Custody'],
      'Criminal Law': ['Defence Law', 'Prosecution'],
      'Personal Injury': ['Compensation Law', 'Insurance Law'],
      'Intellectual Property': ['Patent Law', 'Trademark Law', 'Copyright'],
      'Tax Law': ['Revenue Law', 'GST'],
      'Immigration Law': ['Visa Law', 'Citizenship Law']
    };

    return relatedAreas[area1]?.includes(area2) || 
           relatedAreas[area2]?.includes(area1) || false;
  }

  /**
   * Calculate experience match based on complexity
   */
  private static calculateExperienceMatch(lawyer: User, complexity: string): number {
    const experienceLevel = this.inferExperienceLevel(lawyer);
    
    const experienceComplexityMatrix: Record<string, Record<string, number>> = {
      'junior': { 'simple': 20, 'moderate': 15, 'complex': 5, 'highly_complex': 0 },
      'mid': { 'simple': 20, 'moderate': 20, 'complex': 15, 'highly_complex': 5 },
      'senior': { 'simple': 15, 'moderate': 20, 'complex': 20, 'highly_complex': 15 },
      'expert': { 'simple': 10, 'moderate': 15, 'complex': 20, 'highly_complex': 20 }
    };

    return experienceComplexityMatrix[experienceLevel]?.[complexity] || 0;
  }

  /**
   * Infer experience level from profile data
   */
  private static inferExperienceLevel(lawyer: User): string {
    let experienceScore = 0;

    // Review count and rating
    if (lawyer.review_count) {
      experienceScore += Math.min(30, lawyer.review_count * 2);
    }
    
    if (lawyer.rating_score) {
      experienceScore += lawyer.rating_score * 10;
    }

    // Specialization tags count
    if (lawyer.specialization_tags) {
      experienceScore += Math.min(20, lawyer.specialization_tags.length * 5);
    }

    // Years since membership
    if (lawyer.membership_since) {
      const yearsSince = (Date.now() - new Date(lawyer.membership_since).getTime()) / (1000 * 60 * 60 * 24 * 365);
      experienceScore += Math.min(25, yearsSince * 5);
    }

    if (experienceScore >= 80) return 'expert';
    if (experienceScore >= 60) return 'senior';
    if (experienceScore >= 30) return 'mid';
    return 'junior';
  }

  /**
   * Get complexity levels a lawyer can handle
   */
  private static getComplexityExperience(lawyer: User): string[] {
    const level = this.inferExperienceLevel(lawyer);
    
    const levelComplexity: Record<string, string[]> = {
      'junior': ['simple'],
      'mid': ['simple', 'moderate'],
      'senior': ['simple', 'moderate', 'complex'],
      'expert': ['simple', 'moderate', 'complex', 'highly_complex']
    };

    return levelComplexity[level] || ['simple'];
  }

  /**
   * Calculate location match score
   */
  private static calculateLocationMatch(lawyerLocation: string, jobLocation: string): number {
    // Simple location matching - in real app, use geolocation API
    const lawyerParts = lawyerLocation.toLowerCase().split(',').map(s => s.trim());
    const jobParts = jobLocation.toLowerCase().split(',').map(s => s.trim());
    
    // Check for state/city matches
    const hasCommonLocation = lawyerParts.some(part => 
      jobParts.some(jobPart => 
        part.includes(jobPart) || jobPart.includes(part)
      )
    );
    
    return hasCommonLocation ? 15 : 5; // Partial points for different locations
  }
}