import { ProjectRepository } from '@/database/repositories/project.repository';
import { createLogger } from '@/lib/logger';
import { ValidationError } from '@/lib/errors';
import type { Project, ProjectCreate, ProjectUpdate } from '@/types';

const logger = createLogger('ProjectService');

// ─── Project Service ───────────────────────────────────────────────────────
// Orchestrates project business rules.
// Delegates all database operations to ProjectRepository.

export class ProjectService {
  private readonly repository: ProjectRepository;

  constructor(repository: ProjectRepository) {
    this.repository = repository;
  }

  async getProject(id: string, userId: string): Promise<Project> {
    return this.repository.findById(id, userId);
  }

  async listProjects(userId: string): Promise<Project[]> {
    return this.repository.findAllByUser(userId);
  }

  async createProject(userId: string, input: ProjectCreate): Promise<Project> {
    this._validateCreate(input);
    const project = await this.repository.create(userId, input);
    logger.info('Project created', { project_id: project.id, name: project.name });
    return project;
  }

  async updateProject(id: string, userId: string, input: ProjectUpdate): Promise<Project> {
    return this.repository.update(id, userId, input);
  }

  async archiveProject(id: string, userId: string): Promise<Project> {
    return this.repository.update(id, userId, { status: 'archived' });
  }

  private _validateCreate(input: ProjectCreate): void {
    if (!input.name?.trim()) {
      throw new ValidationError('Project name is required');
    }
    if (input.name.length > 100) {
      throw new ValidationError('Project name must not exceed 100 characters');
    }
  }
}
