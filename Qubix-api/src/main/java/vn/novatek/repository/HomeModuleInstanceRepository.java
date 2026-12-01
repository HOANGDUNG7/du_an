package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.HomeModuleInstance;

public interface HomeModuleInstanceRepository extends JpaRepository<HomeModuleInstance, Long> {
    List<HomeModuleInstance> findAllByOrderByIdDesc();
    List<HomeModuleInstance> findByActiveTrueOrderByIdAsc();
}
