package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.HomeProductGroup;

public interface HomeProductGroupRepository extends JpaRepository<HomeProductGroup, Long> {
    List<HomeProductGroup> findAllByOrderByZoneAscSortOrderAscIdAsc();
    List<HomeProductGroup> findByActiveTrueOrderByZoneAscSortOrderAscIdAsc();
}
