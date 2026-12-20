import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ProductoService } from './producto.service';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';

// Carpeta (en la raíz del proyecto) donde se guardan las imágenes
export const FILES_DIR = 'files';
const MAX_IMAGE_SIZE = 1024 * 1024 * 4; // 4 MB

@ApiTags('producto')
@Controller('producto')
export class ProductoController {
  constructor(private readonly productoService: ProductoService) {}

  // Todas las rutas exigen token, EXCEPTO la que sirve las imágenes (file/:img):
  // una etiqueta <img> del navegador no puede enviar el header Authorization.

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  create(@Body() createProductoDto: CreateProductoDto) {
    return this.productoService.create(createProductoDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findAll() {
    return this.productoService.findAll();
  }

  // Listado con paginación, búsqueda y orden: /producto/back?page=1&limit=10&q=cable&sort=asc
  @Get('back')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async backend(@Req() req: Request) {
    const builder = this.productoService.queryBuilder('productos');
    // Trae también la categoría de cada producto
    builder.leftJoinAndSelect('productos.categoria', 'categoria');

    // Búsqueda por nombre (si existe el valor de búsqueda)
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q) {
      builder.where('productos.nombre ILIKE :q', { q: `%${q}%` });
    }

    // Orden por precio (asc | desc); siempre desempata por id para que las páginas sean estables
    const sort = typeof req.query.sort === 'string' ? req.query.sort.toUpperCase() : '';
    if (sort === 'ASC' || sort === 'DESC') {
      builder.orderBy('productos.precio', sort);
      builder.addOrderBy('productos.id', 'ASC');
    } else {
      builder.orderBy('productos.id', 'ASC');
    }

    // Si no llega nada, toma la página 1
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    // El límite lo controla el Frontend (por defecto 10, máximo 100)
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 10, 1), 100);

    // A partir de qué dato mostrar: si page es 1 empieza en 0 y trae `limit` registros
    builder.skip((page - 1) * limit).take(limit);

    const [data, total] = await builder.getManyAndCount();

    return {
      data,
      total,
      page,
      last_page: Math.ceil(total / limit),
    };
  }

  // Muestra la imagen en el navegador: GET /producto/file/<nombre-del-archivo>
  @Get('file/:img')
  getImagen(@Param('img') imagen: string, @Res() res: Response) {
    res.sendFile(imagen, { root: FILES_DIR }, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ statusCode: 404, message: 'Imagen no encontrada' });
      }
    });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findOne(@Param('id') id: string) {
    return this.productoService.findOne(+id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  update(@Param('id') id: string, @Body() updateProductoDto: UpdateProductoDto) {
    return this.productoService.update(+id, updateProductoDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  remove(@Param('id') id: string) {
    return this.productoService.remove(+id);
  }

  // Sube la imagen de un producto. El campo del formulario debe llamarse "imagen"
  @Post(':id/actualizar-img')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @UseInterceptors(
    FileInterceptor('imagen', {
      // Dónde y con qué nombre se guarda el archivo
      storage: diskStorage({
        destination: `./${FILES_DIR}`,
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname).toLowerCase();
          const nameWithoutExt = file.originalname
            .slice(0, file.originalname.length - ext.length)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 40);
          callback(null, `${nameWithoutExt}-${uniqueSuffix}${ext}`);
        },
      }),
      // Se valida ANTES de guardar: así un archivo no permitido nunca llega a la carpeta
      fileFilter: (req, file, callback) => {
        if (!/\.(png|jpe?g)$/i.test(file.originalname) || !/^image\/(png|jpe?g)$/.test(file.mimetype)) {
          return callback(new BadRequestException('Solo se permiten imágenes PNG o JPG'), false);
        }
        callback(null, true);
      },
      limits: { fileSize: MAX_IMAGE_SIZE },
    }),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File, @Param('id') id: string) {
    if (!file) {
      throw new BadRequestException('No se recibió ninguna imagen (el campo debe llamarse "imagen")');
    }
    return this.productoService.uploadImagen(file, +id);
  }
}
