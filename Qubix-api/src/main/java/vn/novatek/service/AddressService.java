package vn.novatek.service;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.AccountDto.AddressDto;
import vn.novatek.dto.AccountDto.AddressRequest;
import vn.novatek.entity.Address;
import vn.novatek.entity.User;
import vn.novatek.mapper.AddressMapper;
import vn.novatek.repository.AddressRepository;
import vn.novatek.repository.UserRepository;

/**
 * Module Địa chỉ (Tách riêng khỏi Hồ sơ cá nhân):
 * Quản lý CRUD sổ địa chỉ, đặt mặc định, và cung cấp danh sách địa chỉ khi checkout.
 */
@Service
@RequiredArgsConstructor
public class AddressService {
    private final AddressRepository addresses;
    private final UserRepository users;
    private final AddressMapper addressMapper;

    @Transactional(readOnly = true)
    public List<AddressDto> list(Long userId) {
        return addresses.findByUserIdOrderByDefaultAddressDescIdAsc(userId)
                .stream()
                .map(addressMapper::toDto)
                .toList();
    }

    @Transactional
    public AddressDto create(Long userId, AddressRequest r) {
        Address a = addressMapper.toEntity(r);
        a.setUser(userRef(userId));
        a.setDistrict(r.district() == null ? "" : r.district().trim());
        boolean first = addresses.countByUserId(userId) == 0;
        boolean makeDefault = first || Boolean.TRUE.equals(r.isDefault());
        if (makeDefault) clearDefault(userId);
        a.setDefaultAddress(makeDefault);
        return addressMapper.toDto(addresses.save(a));
    }

    @Transactional
    public AddressDto update(Long userId, Long id, AddressRequest r) {
        Address a = addresses.findByIdAndUserId(id, userId).orElseThrow(ApiException::notFound);
        addressMapper.update(r, a);
        a.setDistrict(r.district() == null ? "" : r.district().trim());
        if (Boolean.TRUE.equals(r.isDefault())) {
            clearDefault(userId);
            a.setDefaultAddress(true);
        }
        return addressMapper.toDto(a);
    }

    @Transactional
    public AddressDto setDefault(Long userId, Long id) {
        Address a = addresses.findByIdAndUserId(id, userId).orElseThrow(ApiException::notFound);
        clearDefault(userId);
        a.setDefaultAddress(true);
        return addressMapper.toDto(a);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        Address a = addresses.findByIdAndUserId(id, userId).orElseThrow(ApiException::notFound);
        boolean wasDefault = a.isDefaultAddress();
        addresses.delete(a);
        addresses.flush();
        if (wasDefault) {
            addresses.findByUserIdOrderByDefaultAddressDescIdAsc(userId).stream().findFirst()
                    .ifPresent(n -> n.setDefaultAddress(true));
        }
    }

    private void clearDefault(Long userId) {
        addresses.findByUserIdOrderByDefaultAddressDescIdAsc(userId).forEach(x -> x.setDefaultAddress(false));
        addresses.flush();
    }

    private User userRef(Long id) {
        return users.getReferenceById(id);
    }
}
