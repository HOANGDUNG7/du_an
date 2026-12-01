package vn.novatek.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.AppSetting;

public interface AppSettingRepository extends JpaRepository<AppSetting, String> {
}
