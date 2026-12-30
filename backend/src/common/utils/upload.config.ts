import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID as uuid } from 'crypto';
import * as fs from 'fs';
import { BadRequestException } from '@nestjs/common';

const ALLOWED_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    '.docx',
  ],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
};

export const uploadDir = join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

export const multerConfig = {
  storage: diskStorage({
    destination: uploadDir,
    // The extension comes from the checked file type, never from the visitor.
    filename: (_req, file, callback) =>
      callback(null, `${uuid()}${ALLOWED_TYPES[file.mimetype][0]}`),
  }),
  fileFilter: (_req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    if (!ALLOWED_TYPES[file.mimetype]?.includes(extension)) {
      return callback(
        new BadRequestException('Please upload a PDF, Word, PNG, JPG or WEBP file.'),
        false,
      );
    }
    callback(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
};
