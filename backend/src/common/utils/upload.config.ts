import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { v4 as uuid } from 'uuid';
import * as fs from 'fs';

const uploadDir = join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

export const multerConfig = {
  storage: diskStorage({
    destination: uploadDir,
    filename: (req, file, callback) => {
      let ext = extname(file.originalname);
      if (!ext) {
        const mimeMap: Record<string, string> = {
          'image/png': '.png',
          'image/jpeg': '.jpg',
          'image/jpg': '.jpg',
          'image/webp': '.webp',
          'application/pdf': '.pdf',
          'application/msword': '.doc',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
        };
        ext = mimeMap[file.mimetype] || '';
      }
      const uniqueSuffix = `${uuid()}${ext}`;
      callback(null, uniqueSuffix);
    },
  }),
  fileFilter: (req, file, callback) => {
    const allowedExtensions = /\.(pdf|doc|docx|png|jpg|jpeg|webp)$/i;
    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp'
    ];
    if (!file.originalname.match(allowedExtensions) && !allowedMimeTypes.includes(file.mimetype)) {
      return callback(new Error('Only PDF, Word, and Image (PNG, JPG, WEBP) documents are allowed!'), false);
    }
    callback(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
};
