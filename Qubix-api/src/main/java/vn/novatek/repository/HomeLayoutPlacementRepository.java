package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.HomeLayoutPlacement;

public interface HomeLayoutPlacementRepository extends JpaRepository<HomeLayoutPlacement, Long> {
    List<HomeLayoutPlacement> findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc(String layoutKey);
    List<HomeLayoutPlacement> findByLayoutKeyAndActiveTrueOrderByZoneAscSortOrderAscIdAsc(String layoutKey);
    void deleteByLayoutKey(String layoutKey);
    void deleteByModuleKey(String moduleKey);
}
