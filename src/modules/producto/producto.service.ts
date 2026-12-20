import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { Producto } from './entities/producto.entity';
import { Repository } from 'typeorm/browser/repository/Repository.js';
import { InjectRepository } from '@nestjs/typeorm/dist/common/typeorm.decorators';
import { join } from 'path';
import { unlink } from 'fs/promises';

@Injectable()
export class ProductoService {

  constructor(@InjectRepository(Producto) private readonly productoRepository: Repository<Producto>) {}
  
  queryBuilder(alias: string) {
    return this.productoRepository.createQueryBuilder(alias);
  }

  create(createProductoDto: CreateProductoDto) {
    return this.productoRepository.save(createProductoDto);
  }

  findAll() {
    return this.productoRepository.find({ relations: { categoria: true } });
  }

  findOne(id: number) {
    return this.productoRepository.findOne({ 
      where: { 
        id:id 
      },
      relations: { categoria: true }
    });
  }

  update(id: number, updateProductoDto: UpdateProductoDto) {
    return this.productoRepository.update(id, updateProductoDto);
  }

  remove(id: number) {
    return this.productoRepository.delete(id);
  }

  // Guarda en la BDD el nombre del archivo que multer dejó en la carpeta files
  async uploadImagen(file: Express.Multer.File, id: number) {
    const producto = await this.productoRepository.findOne({ where: { id } });

    if (!producto) {
      await this.borrarArchivo(file.filename); // no dejamos archivos huérfanos
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }

    const imagenAnterior = producto.image;
    await this.productoRepository.update(id, { image: file.filename });

    // Al reemplazar la imagen se borra la anterior
    if (imagenAnterior) {
      await this.borrarArchivo(imagenAnterior);
    }

    return { id, image: file.filename };
  }

  private async borrarArchivo(nombre: string) {
    try {
      await unlink(join(process.cwd(), 'files', nombre));
    } catch {
      // si el archivo ya no existe no pasa nada
    }
  }
}
