# Architecture Documentation

## Overview

This application follows a layered architecture pattern with clear separation of concerns, dependency injection, and centralized configuration management.

## Architecture Principles

1. **Separation of Concerns**: Each layer has a specific responsibility
2. **Dependency Inversion**: High-level modules don't depend on low-level modules
3. **Interface Segregation**: Clients shouldn't be forced to depend on interfaces they don't use
4. **Single Responsibility**: Each class/module has one reason to change
5. **Open/Closed**: Open for extension, closed for modification

## Directory Structure

```
src/
├── lib/
│   ├── config/           # Environment and feature configuration
│   ├── contracts/        # Interface definitions and contracts
│   ├── adapters/         # External service adapters (Supabase, etc.)
│   ├── repos/           # Repository implementations
│   ├── types/           # Shared type definitions
│   ├── utils/           # Utility functions and helpers
│   ├── errors/          # Error definitions and handling
│   ├── notifications/   # Notification management
│   └── routing/         # Route building and navigation
├── components/          # React components
├── pages/              # Page components
├── hooks/              # Custom React hooks
├── types/              # Type definitions (being consolidated)
└── integrations/       # External integrations (legacy)
```

## Layer Responsibilities

### Configuration Layer (`src/lib/config/`)

**Purpose**: Centralized configuration management
- **Environment**: Manages environment variables and validation
- **Features**: Controls feature flags and toggles

**Benefits**:
- Single source of truth for configuration
- Type-safe environment access
- Easy feature flag management
- Environment validation at startup

### Contracts Layer (`src/lib/contracts/`)

**Purpose**: Define interfaces and contracts
- **Repository Interfaces**: Standard CRUD operations
- **Adapter Interfaces**: External service contracts
- **Type Definitions**: Shared interfaces

**Benefits**:
- Enforces consistent APIs
- Enables dependency inversion
- Makes testing easier with mocks
- Provides clear boundaries between layers

### Adapters Layer (`src/lib/adapters/`)

**Purpose**: Implement external service integrations
- **Supabase Adapter**: Database, auth, storage, realtime
- **Future Adapters**: Email, SMS, payment services

**Benefits**:
- Isolates external dependencies
- Provides consistent error handling
- Enables service switching
- Standardizes result patterns

### Repository Layer (`src/lib/repos/`)

**Purpose**: Data access abstraction
- **Jobs Repository**: Job-related data operations
- **Users Repository**: User-related data operations
- **Matters Repository**: Matter-related data operations

**Benefits**:
- Hides data source complexity
- Provides business-focused APIs
- Enables caching strategies
- Simplifies testing

### Utilities Layer (`src/lib/utils/`)

**Purpose**: Shared utility functions
- **Logger**: Centralized logging
- **Result Types**: Functional error handling
- **Validators**: Input validation
- **Formatters**: Data formatting

**Benefits**:
- Reduces code duplication
- Provides consistent behavior
- Enables better debugging
- Improves maintainability

## Key Patterns

### Result Pattern

Instead of throwing exceptions, we use a Result type for explicit error handling:

```typescript
// Before (error-prone)
async function getUser(id: string): Promise<User> {
  const user = await database.findUser(id);
  if (!user) throw new Error('User not found');
  return user;
}

// After (explicit)
async function getUser(id: string): Promise<Result<User, Error>> {
  const result = await database.findUser(id);
  if (result.success) {
    return success(result.data);
  }
  return failure(new NotFoundError('User', id));
}
```

### Repository Pattern

Repositories provide a consistent interface for data access:

```typescript
// Instead of calling Supabase directly
const { data, error } = await supabase.from('jobs').select('*');

// Use repository with consistent error handling
const result = await jobsRepo.list({ limit: 10 });
if (result.success) {
  const jobs = result.data.items;
}
```

### Adapter Pattern

Adapters isolate external dependencies:

```typescript
// Instead of tight coupling
import { supabase } from '@/integrations/supabase/client';

// Use adapter interface
import { dbAdapter } from '@/lib/adapters';
const result = await dbAdapter.query('jobs', { limit: 10 });
```

### Dependency Injection

Components receive dependencies rather than creating them:

```typescript
// Before (tight coupling)
class JobService {
  private supabase = createSupabaseClient();
  
  async getJobs() {
    return this.supabase.from('jobs').select('*');
  }
}

// After (dependency injection)
class JobService {
  constructor(private db: DatabaseAdapter) {}
  
  async getJobs() {
    return this.db.query('jobs', {});
  }
}
```

## Error Handling Strategy

### Centralized Error Types

All errors extend from `AppError` with specific subtypes:

```typescript
- AppError (base)
  - ValidationError
  - AuthenticationError
  - AuthorizationError
  - NotFoundError
  - NetworkError
  - DatabaseError
```

### Result Pattern for Error Propagation

Functions return `Result<T, Error>` instead of throwing:

```typescript
function divide(a: number, b: number): Result<number, Error> {
  if (b === 0) {
    return failure(new ValidationError('Cannot divide by zero'));
  }
  return success(a / b);
}
```

## Testing Strategy

### Unit Testing

- **Pure Functions**: Test inputs/outputs
- **Services**: Mock dependencies via interfaces
- **Components**: Test behavior, not implementation

### Integration Testing

- **Repository Tests**: Test against real database
- **API Tests**: Test full request/response cycles
- **E2E Tests**: Test complete user workflows

### Mock Strategy

Use interfaces for easy mocking:

```typescript
// Test setup
const mockDbAdapter: DatabaseAdapter = {
  query: jest.fn(),
  insert: jest.fn(),
  // ... other methods
};

const jobService = new JobService(mockDbAdapter);
```

## Performance Considerations

### Caching Strategy

- **Repository Level**: Cache frequently accessed data
- **Component Level**: Use React Query for UI state
- **Database Level**: Leverage Supabase caching

### Lazy Loading

- **Components**: Dynamic imports for code splitting
- **Data**: Load data as needed, not upfront
- **Routes**: Lazy load page components

### Bundle Optimization

- **Tree Shaking**: Import only what's needed
- **Code Splitting**: Split by routes and features
- **Asset Optimization**: Compress images and files

## Migration Guide

### Phase 1: Foundation (Completed)
- ✅ Create configuration layer
- ✅ Define repository contracts
- ✅ Implement Supabase adapters
- ✅ Set up centralized types

### Phase 2: Repository Migration (In Progress)
- 🔄 Migrate existing repositories to new contracts
- 🔄 Update imports to use new structure
- 🔄 Add Result pattern to existing functions

### Phase 3: Component Updates (Planned)
- 📋 Update components to use new repositories
- 📋 Replace direct Supabase calls with adapters
- 📋 Implement proper error handling

### Phase 4: Testing & Documentation (Planned)
- 📋 Add comprehensive tests
- 📋 Update component documentation
- 📋 Performance optimization

## Benefits Achieved

1. **Maintainability**: Clear structure and separation of concerns
2. **Testability**: Dependency injection and interface-based design
3. **Scalability**: Modular architecture supports growth
4. **Reliability**: Centralized error handling and validation
5. **Developer Experience**: Consistent APIs and better tooling

## Future Considerations

1. **Microservices**: Architecture supports service extraction
2. **Multiple Databases**: Adapter pattern enables multi-db support
3. **Caching**: Repository layer can add caching transparently
4. **Event System**: Add event-driven architecture
5. **Monitoring**: Centralized logging supports observability

## Contributing

When adding new features:

1. **Define Contracts First**: Create interfaces before implementations
2. **Use Result Pattern**: Return Results instead of throwing
3. **Add Tests**: Include unit and integration tests
4. **Update Documentation**: Keep this document current
5. **Follow Patterns**: Use existing patterns consistently

## Questions & Support

For architecture questions or suggestions:
- Create an issue with the `architecture` label
- Discuss in team meetings
- Reference this document in code reviews
