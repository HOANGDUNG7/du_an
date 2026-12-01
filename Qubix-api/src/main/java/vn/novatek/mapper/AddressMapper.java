package vn.novatek.mapper;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import vn.novatek.dto.AccountDto.AddressDto;
import vn.novatek.dto.AccountDto.AddressRequest;
import vn.novatek.entity.Address;

@Mapper
public interface AddressMapper {

    @Mapping(target = "isDefault", source = "defaultAddress")
    AddressDto toDto(Address address);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "defaultAddress", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    Address toEntity(AddressRequest request);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "defaultAddress", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    void update(AddressRequest request, @MappingTarget Address address);
}
