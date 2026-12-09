import { Router } from 'express';
import {
  bootstrapMegaFolders,
  connectMega,
  createMegaFolder,
  deleteMegaFile,
  disconnectMega,
  getMegaStatus,
  issueMediaToken,
  listMegaFiles,
  renameMegaFile,
  streamMegaMedia,
  uploadMegaFile,
} from '../controllers/megaController.js';
import { requireAuthorizedCouple } from '../middleware/authMiddleware.js';
import { uploadMiddleware } from '../middleware/uploadValidator.js';

const router = Router();

router.get('/stream/:nodeId', streamMegaMedia);

router.use(requireAuthorizedCouple);
router.get('/status', getMegaStatus);
router.post('/connect', connectMega);
router.post('/disconnect', disconnectMega);
router.post('/folders/bootstrap', bootstrapMegaFolders);
router.post('/folders', createMegaFolder);
router.get('/files', listMegaFiles);
router.post('/upload', uploadMiddleware.single('file'), uploadMegaFile);
router.get('/media-token/:nodeId', issueMediaToken);
router.patch('/files/:nodeId', renameMegaFile);
router.delete('/files/:nodeId', deleteMegaFile);

export default router;
