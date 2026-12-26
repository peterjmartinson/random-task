import { describe, it, expect } from 'vitest';
import { runPipeline } from '../src/pipeline/index.js';
import { AppConfigSchema } from '../src/config/config.schema.js';

describe('End-to-End Pipeline Integration', () => {
  const config = AppConfigSchema.parse({
    max_tasks: 5,
    default_start_location: '123 Home St, Anytown, USA',
    maps: { enabled: true },
  });

  it('should run full mock pipeline and generate valid agenda JSON', async () => {
    const targetDate = new Date('2026-08-13');
    const result = await runPipeline({
      config,
      targetDate,
      mock: true,
    });

    expect(result.date).toBe('2026-08-13');
    expect(result.metadata.generated_at).toBeDefined();
    expect(result.agenda).toBeDefined();
    expect(result.sections).toBeDefined();
    expect(result.sections.length).toBeGreaterThan(0);

    // Verify deduplication merged duplicate event/task
    const syncEvent = result.agenda.find((e) => e.title === 'Project Sync w/ Sarah');
    expect(syncEvent).toBeDefined();
    expect(syncEvent?.accessory).toContain('Phone: (555) 012-3456');
    expect(syncEvent?.description).toBe('Sync regarding sprint pipeline. Call Sarah at (555) 012-3456.');

    // Verify past due accessory tag in sections
    const allSectionTasks = result.sections.flatMap(s => s.tasks);
    const pastDueTask = allSectionTasks.find((t) => t.title === 'Draft weekly project budget');
    expect(pastDueTask).toBeDefined();
    expect(pastDueTask?.accessory).toBe('PAST DUE');
  });

  it('should omit drive time and leave-by when maps.enabled is false while keeping description', async () => {
    const noMapsConfig = AppConfigSchema.parse({
      max_tasks: 5,
      default_start_location: '123 Home St, Anytown, USA',
      maps: { enabled: false },
    });
    const result = await runPipeline({
      config: noMapsConfig,
      targetDate: new Date('2026-08-13'),
      mock: true,
    });

    const dentistEvent = result.agenda.find((e) => e.title === 'Dentist Appointment');
    expect(dentistEvent).toBeDefined();
    expect(dentistEvent?.accessory).toBe('Address: 104 Main St, Anytown, USA');
    expect(dentistEvent?.accessory).not.toContain('Leave by');
    expect(dentistEvent?.description).toBe('Routine cleaning. Address: 104 Main St');
  });
});
