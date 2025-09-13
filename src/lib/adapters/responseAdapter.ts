import type { JobResponse, JobResponseWithLawyer, NegotiationThread } from '@/types/domains/negotiation.types';
import type { User } from '@/types/domains/user.types';

export const responseAdapter = {
  toDomain: (
    dbResponse: JobResponse,
    threads: NegotiationThread[],
    lawyer: User
  ): JobResponseWithLawyer => {
    return {
      ...dbResponse,
      lawyer
    };
  }
};