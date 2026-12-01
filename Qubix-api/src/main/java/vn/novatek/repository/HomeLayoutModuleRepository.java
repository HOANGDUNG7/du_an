package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.HomeLayoutModule;

public interface HomeLayoutModuleRepository extends JpaRepository<HomeLayoutModule, Long> {
    List<HomeLayoutModule> findAllByOrderByZoneAscSortOrderAscIdAsc();
    List<HomeLayoutModule> findByActiveTrueOrderByZoneAscSortOrderAscIdAsc();
}
