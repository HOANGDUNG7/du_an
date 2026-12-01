package vn.novatek.mapper;

import org.mapstruct.Mapper;
import vn.novatek.dto.AdminDto.AdminUserItem;
import vn.novatek.dto.AuthDto.UserDto;
import vn.novatek.entity.User;

@Mapper
public interface UserMapper {
    UserDto toDto(User user);

    AdminUserItem toAdminItem(User user);
}
