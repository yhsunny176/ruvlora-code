import { Controller, Get, Post, Body, UseGuards, ConflictException } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../database';
import { fragranceNotes } from '../../database/schema';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthScope, Roles, Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { FragranceNoteSchema, type FragranceNote } from '@ruvlora/shared';

@Controller('catalog/notes')
export class NotesController {
  @Get()
  @Public()
  async getNotes() {
    return db
      .select()
      .from(fragranceNotes)
      .orderBy(asc(fragranceNotes.category), asc(fragranceNotes.name));
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager')
  async createNote(@Body(new ZodValidationPipe(FragranceNoteSchema)) dto: FragranceNote) {
    const existing = await db
      .select({ id: fragranceNotes.id })
      .from(fragranceNotes)
      .where(eq(fragranceNotes.slug, dto.slug))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException(`Fragrance note slug already exists: ${dto.slug}`);
    }

    const [newNote] = await db
      .insert(fragranceNotes)
      .values({
        name: dto.name,
        slug: dto.slug,
        category: dto.category,
        iconUrl: dto.iconUrl,
      })
      .returning();

    return newNote;
  }
}
