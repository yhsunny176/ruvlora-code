import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  ConflictException,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../../database';
import { fragranceNotes, productNotes } from '../../database/schema';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthScope, Roles, Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { FragranceNoteSchema, type FragranceNote } from '@ruvlora/shared';

const NoteUpdateSchema = FragranceNoteSchema.partial();
type NoteUpdateDto = Partial<FragranceNote>;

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

  @Get('admin')
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  async listAdminNotes() {
    const [allNotes, usage] = await Promise.all([
      db
        .select()
        .from(fragranceNotes)
        .orderBy(asc(fragranceNotes.category), asc(fragranceNotes.name)),
      db
        .select({ noteId: productNotes.noteId, count: sql<number>`count(*)::int` })
        .from(productNotes)
        .groupBy(productNotes.noteId),
    ]);
    const usageMap = new Map(usage.map((u) => [u.noteId, u.count]));
    return allNotes.map((note) => ({ ...note, usageCount: usageMap.get(note.id) ?? 0 }));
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

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager')
  async updateNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(NoteUpdateSchema)) dto: NoteUpdateDto,
  ) {
    const [existing] = await db
      .select()
      .from(fragranceNotes)
      .where(eq(fragranceNotes.id, id))
      .limit(1);
    if (!existing) {
      throw new NotFoundException(`Fragrance note not found: ${id}`);
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const [slugOwner] = await db
        .select({ id: fragranceNotes.id })
        .from(fragranceNotes)
        .where(eq(fragranceNotes.slug, dto.slug))
        .limit(1);
      if (slugOwner && slugOwner.id !== id) {
        throw new ConflictException(`Fragrance note slug already exists: ${dto.slug}`);
      }
    }

    const payload: Record<string, unknown> = {};
    if (dto.name !== undefined) payload['name'] = dto.name;
    if (dto.slug !== undefined) payload['slug'] = dto.slug;
    if (dto.category !== undefined) payload['category'] = dto.category;
    if (dto.iconUrl !== undefined) payload['iconUrl'] = dto.iconUrl;
    if (Object.keys(payload).length === 0) return existing;

    const [updated] = await db
      .update(fragranceNotes)
      .set(payload)
      .where(eq(fragranceNotes.id, id))
      .returning();
    return updated;
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager')
  async deleteNote(@Param('id', ParseUUIDPipe) id: string) {
    const [existing] = await db
      .select({ id: fragranceNotes.id })
      .from(fragranceNotes)
      .where(eq(fragranceNotes.id, id))
      .limit(1);
    if (!existing) {
      throw new NotFoundException(`Fragrance note not found: ${id}`);
    }

    const [usage] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(productNotes)
      .where(eq(productNotes.noteId, id));
    if ((usage?.count ?? 0) > 0) {
      throw new ConflictException('Cannot delete a note that is used by products.');
    }

    await db.delete(fragranceNotes).where(eq(fragranceNotes.id, id));
    return { deleted: true, id };
  }
}
