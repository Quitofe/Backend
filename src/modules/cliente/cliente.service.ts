import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { Cliente } from './entities/cliente.entity';

@Injectable()
export class ClienteService {

  constructor(@InjectRepository(Cliente) private readonly clienteRepository: Repository<Cliente>) {}

  async create(createClienteDto: CreateClienteDto) {
    // No permitimos dos clientes con el mismo DNI
    const existe = await this.clienteRepository.findOne({ where: { dni: createClienteDto.dni.trim() } });
    if (existe) {
      throw new ConflictException('Ya existe un cliente registrado con ese DNI');
    }

    return this.clienteRepository.save(
      this.clienteRepository.create({
        nombre_completo: createClienteDto.nombre_completo.trim(),
        dni: createClienteDto.dni.trim(),
        telefono: createClienteDto.telefono.trim(),
      }),
    );
  }

  findAll() {
    return this.clienteRepository.find();
  }

  findOne(id: number) {
    return this.clienteRepository.findOne({ where: { id } });
  }

  // Busca por DNI (completo o parte) o por nombre_completo. Devuelve el primer cliente que coincida
  buscar(buscar: string) {
    const q = buscar.trim();
    return this.clienteRepository.findOne({
      where: [
        { dni: ILike(`%${q}%`) },
        { nombre_completo: ILike(`%${q}%`) },
      ],
      order: { id: 'ASC' },
    });
  }

  update(id: number, updateClienteDto: UpdateClienteDto) {
    return this.clienteRepository.update(id, updateClienteDto);
  }

  remove(id: number) {
    return this.clienteRepository.delete(id);
  }
}
